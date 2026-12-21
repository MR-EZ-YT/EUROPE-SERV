import { createServer } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';
import { MAP_LAYOUT_LIST } from '../map-layouts.js';

const PORT = Number(process.env.PORT) || 8080;
const ALLOWED_ORIGINS = new Set((process.env.ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean));
const MODES = Object.freeze({
  '1v1': { players: 2, goal: 10, seconds: 240, ffa: false },
  '2v2': { players: 4, goal: 16, seconds: 300, ffa: false },
  '3v3': { players: 6, goal: 20, seconds: 360, ffa: false },
  gun: { players: 6, goal: 34, seconds: 600, ffa: true },
});
const MAP_COUNT = MAP_LAYOUT_LIST.length;
const rooms = new Map();
const sessions = new Map();
const sessionsBySocket = new WeakMap();

// Combat tuning mirrors the weapon catalog in /data.js. Damage, cadence, range and ammo are
// selected here by weapon index; clients never send a damage or score value.
const WEAPONS = [
  { damage:18, rate:.13, magazine:30, reserve:120, reload:1.8, range:75, pellets:1, spread:.012, secondary:35, secondaryCooldown:5 },
  { damage:20, rate:.11, magazine:28, reserve:112, reload:1.9, range:70, pellets:1, spread:.012, secondary:28, secondaryCooldown:2.2 },
  { damage:24, rate:.19, magazine:24, reserve:96, reload:2, range:65, pellets:1, spread:.012, secondary:34, secondaryCooldown:2.8 },
  { damage:17, rate:.075, magazine:36, reserve:144, reload:1.85, range:62, pellets:3, spread:.018, secondary:14, secondaryCooldown:2.5 },
  { damage:16, rate:.085, magazine:34, reserve:136, reload:2.1, range:67, pellets:1, spread:.012, secondary:30, secondaryCooldown:4 },
  { damage:22, rate:.16, magazine:26, reserve:104, reload:1.75, range:58, pellets:1, spread:.012, secondary:30, secondaryCooldown:2.4 },
  { damage:12, rate:.065, magazine:40, reserve:160, reload:1.65, range:38, pellets:1, spread:.025, secondary:16, secondaryCooldown:1.8 },
  { damage:10, rate:.055, magazine:48, reserve:192, reload:1.7, range:35, pellets:1, spread:.03, secondary:13, secondaryCooldown:1.6 },
  { damage:14, rate:.08, magazine:36, reserve:144, reload:1.8, range:42, pellets:1, spread:.012, secondary:24, secondaryCooldown:3.2 },
  { damage:11, rate:.06, magazine:42, reserve:168, reload:1.55, range:40, pellets:1, spread:.012, secondary:20, secondaryCooldown:2.1 },
  { damage:15, rate:.095, magazine:32, reserve:128, reload:1.6, range:36, pellets:1, spread:.012, secondary:25, secondaryCooldown:2.5 },
  { damage:8, rate:.8, magazine:8, reserve:40, reload:2.15, range:18, pellets:8, spread:.09, secondary:35, secondaryCooldown:4 },
  { damage:11, rate:.95, magazine:6, reserve:36, reload:2.3, range:16, pellets:6, spread:.085, secondary:48, secondaryCooldown:3.5 },
  { damage:7, rate:.68, magazine:9, reserve:45, reload:2, range:20, pellets:9, spread:.1, secondary:30, secondaryCooldown:3.4 },
  { damage:6, rate:.42, magazine:12, reserve:48, reload:2.4, range:15, pellets:6, spread:.1, secondary:36, secondaryCooldown:3.6 },
  { damage:80, rate:1.25, magazine:5, reserve:25, reload:2.5, range:180, pellets:1, spread:.001, secondary:0, secondaryCooldown:0 },
  { damage:68, rate:1.05, magazine:6, reserve:30, reload:2.3, range:150, pellets:1, spread:.001, secondary:82, secondaryCooldown:4.5 },
  { damage:42, rate:.42, magazine:12, reserve:60, reload:2, range:115, pellets:1, spread:.003, secondary:0, secondaryCooldown:0 },
  { damage:58, rate:.8, magazine:7, reserve:35, reload:2.2, range:135, pellets:1, spread:.0015, secondary:65, secondaryCooldown:3.8 },
  { damage:34, rate:.27, magazine:15, reserve:75, reload:2, range:100, pellets:2, spread:.004, secondary:25, secondaryCooldown:2.7 },
  { damage:24, rate:.28, magazine:20, reserve:80, reload:2.1, range:58, pellets:1, spread:.012, secondary:45, secondaryCooldown:6 },
  { damage:32, rate:.5, magazine:16, reserve:64, reload:2, range:95, pellets:1, spread:.012, secondary:48, secondaryCooldown:3.2 },
  { damage:20, rate:.22, magazine:24, reserve:96, reload:2.2, range:65, pellets:1, spread:.012, secondary:42, secondaryCooldown:4.8 },
  { damage:28, rate:.38, magazine:18, reserve:72, reload:2.25, range:72, pellets:1, spread:.012, secondary:32, secondaryCooldown:3.3 },
  { damage:25, rate:.3, magazine:12, reserve:60, reload:1.4, range:42, pellets:1, spread:.012, secondary:18, secondaryCooldown:1.6 },
  { damage:38, rate:.48, magazine:6, reserve:36, reload:1.7, range:55, pellets:1, spread:.006, secondary:52, secondaryCooldown:3 },
  { damage:16, rate:.12, magazine:20, reserve:100, reload:1.35, range:34, pellets:1, spread:.012, secondary:22, secondaryCooldown:2 },
  { damage:17, rate:.095, magazine:60, reserve:180, reload:3.2, range:62, pellets:1, spread:.025, secondary:28, secondaryCooldown:3.5 },
  { damage:30, rate:.85, magazine:6, reserve:24, reload:2.8, range:55, pellets:1, spread:.012, secondary:50, secondaryCooldown:5 },
  { damage:36, rate:.65, magazine:10, reserve:40, reload:2.5, range:100, pellets:1, spread:.012, secondary:55, secondaryCooldown:5.5 },
  { damage:15, rate:.075, magazine:32, reserve:128, reload:1.7, range:42, pellets:1, spread:.022, secondary:0, secondaryCooldown:1.25, dash:{distance:6.6,duration:.34,cooldown:1.25} },
  { damage:22, rate:.18, magazine:24, reserve:96, reload:1.9, range:68, pellets:1, spread:.012, secondary:0, secondaryCooldown:3.4, dash:{distance:10.5,duration:.54,cooldown:3.4} },
  { damage:28, rate:.6, magazine:8, reserve:32, reload:2.2, range:45, pellets:1, spread:.012, secondary:0, secondaryCooldown:0, dash:{distance:8.5,duration:.44,cooldown:0,once:true,damage:70,hitRadius:1.6} },
  { damage:23, rate:.24, magazine:24, reserve:96, reload:2.1, range:70, pellets:1, spread:.012, secondary:0, secondaryCooldown:2.8, dash:{distance:8,duration:.42,cooldown:2.8,wallBoost:24.5} },
];
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const now = () => Date.now();

function send(socket, message) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}
function sendError(session, code, message) {
  send(session.socket, { type: 'error', code, message });
}
function cleanName(value) {
  const name = String(value ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 20);
  return name || 'Joueur';
}
function validMapIndex(index) { return Number.isInteger(index) && index >= 0 && index < MAP_COUNT; }
function newRoomCode() {
  let code;
  do { code = [...randomBytes(8)].map(byte => ROOM_CODE_ALPHABET[byte & 31]).join(''); } while (rooms.has(code));
  return code;
}
function roomView(room) {
  return {
    code: room.code, mode: room.mode, mapIndex: room.mapIndex, visibility: room.visibility,
    hostId: room.hostId, maxPlayers: room.maxPlayers, phase: room.phase,
    players: room.playerIds.map(id => {
      const player = sessions.get(id);
      return player ? { id: player.id, name: player.name, team: player.team, ready: player.ready } : null;
    }).filter(Boolean),
  };
}
function broadcastRoom(room) {
  const message = { type: 'roomState', room: roomView(room) };
  for (const id of room.playerIds) send(sessions.get(id)?.socket, message);
}
function countTeam(room, team) {
  return room.playerIds.reduce((count, id) => count + (sessions.get(id)?.team === team ? 1 : 0), 0);
}
function assignBalancedTeam(room, session) {
  if (room.mode === 'gun') { session.team = null; return; }
  session.team = countTeam(room, 0) <= countTeam(room, 1) ? 0 : 1;
}
function rebalanceTeams(room) {
  if (room.mode === 'gun') {
    for (const id of room.playerIds) sessions.get(id).team = null;
    return;
  }
  room.playerIds.forEach((id, index) => { sessions.get(id).team = index % 2; });
}
function attachPlayer(room, session) {
  room.playerIds.push(session.id);
  session.roomCode = room.code;
  session.ready = false;
  assignBalancedTeam(room, session);
}
function teamSpawn(room, player) {
  const index = room.playerIds.indexOf(player.id);
  if (room.mode === 'gun') {
    const columns = [-15, -9, -3, 3, 9, 15];
    const side = index % 2 === 0 ? 1 : -1;
    return { x: columns[index % columns.length], y: 0, z: side * 26, yaw: side === 1 ? 0 : Math.PI };
  }
  const teammates = room.playerIds.filter(id => sessions.get(id)?.team === player.team);
  const slot = teammates.indexOf(player.id);
  const x = (slot - (teammates.length - 1) / 2) * 5;
  const side = player.team === 0 ? 1 : -1;
  return { x, y: 0, z: side * 27, yaw: side === 1 ? 0 : Math.PI };
}
function createWeaponRuntime(index) {
  const weapon = WEAPONS[index];
  return { magazine: weapon.magazine, reserve: weapon.reserve, reloadUntil: 0, specialUntil: 0, lastShotAt: 0 };
}
function validLoadout(value) {
  if (!Array.isArray(value) || value.length !== 4) return null;
  const loadout = value.map(Number);
  if (loadout.some(index => !Number.isInteger(index) || index < 0 || index >= WEAPONS.length)) return null;
  return loadout;
}
function makeMatchPlayer(room, session, startTime) {
  const spawn = teamSpawn(room, session);
  const loadout = validLoadout(session.loadout) || [0, 1, 2, 3];
  const ammo = Object.fromEntries([...new Set(loadout)].map(index => [index, createWeaponRuntime(index)]));
  if (room.mode === 'gun') for (let index = 0; index < WEAPONS.length; index++) ammo[index] = createWeaponRuntime(index);
  const weapon = room.mode === 'gun' ? 0 : loadout[0];
  return {
    id: session.id, name: session.name, team: session.team, loadout, slot: 0, weapon, ammo,
    x: spawn.x, y: spawn.y, z: spawn.z, yaw: spawn.yaw, pitch: 0, sliding: false,
    health: 100, alive: true, respawnAt: 0, kills: 0, deaths: 0, level: 0,
    dashReadyAt: {}, dashUsed: {}, lastStateAt: startTime, lastAttackerId: null,
  };
}
function matchScores(room) {
  if (!room.match) return [0, 0];
  if (!MODES[room.mode].ffa) return [...room.match.teamScores];
  const leaders = [...room.match.players.values()].sort((a, b) => b.level - a.level || b.kills - a.kills || a.name.localeCompare(b.name));
  return [leaders[0]?.level || 0, leaders[1]?.level || 0];
}
function matchState(room) {
  const match = room.match;
  if (!match) return null;
  const timeRemaining = Math.max(0, (match.endsAt - now()) / 1000);
  const players = [...match.players.values()].map(player => {
    const ammo = player.ammo[player.weapon] || createWeaponRuntime(player.weapon);
    return {
      id: player.id, name: player.name, team: player.team, x: player.x, y: player.y, z: player.z,
      yaw: player.yaw, pitch: player.pitch, sliding: player.sliding, health: player.health, alive: player.alive,
      respawnIn: player.alive ? 0 : Math.max(0, (player.respawnAt - now()) / 1000),
      kills: player.kills, deaths: player.deaths, level: player.level, weapon: player.weapon,
      slot: player.slot, magazine: ammo.magazine, reserve: ammo.reserve,
      reloadIn: Math.max(0, (ammo.reloadUntil - now()) / 1000),
      specialIn: Math.max(0, (ammo.specialUntil - now()) / 1000),
      dashRemaining: WEAPONS[player.weapon]?.dash ? Math.max(0, ((player.dashReadyAt[player.weapon] || 0) - now()) / 1000) : 0,
      dashUsed: Boolean(player.dashUsed[player.weapon]),
      lastAttackerId: player.lastAttackerId, loadout: player.loadout,
    };
  });
  return { roomCode: room.code, mode: room.mode, mapIndex: room.mapIndex, timeRemaining, scores: matchScores(room), players };
}
function broadcastMatchState(room, type = 'matchState') {
  const state = matchState(room);
  if (!state) return;
  const message = { type, ...state };
  for (const id of room.playerIds) send(sessions.get(id)?.socket, message);
}
function broadcastMatchEvent(room, event) {
  const message = { type: 'matchEvent', ...event };
  for (const id of room.playerIds) send(sessions.get(id)?.socket, message);
}
function startRoomMatch(session) {
  const room = rooms.get(session.roomCode);
  if (!room) return sendError(session, 'not_in_room', 'Tu n’es pas dans un salon.');
  if (room.hostId !== session.id) return sendError(session, 'host_only', 'Seul l’hôte peut lancer la partie.');
  if (room.phase !== 'lobby') return sendError(session, 'room_locked', 'Une partie est déjà en cours.');
  if (room.playerIds.length !== room.maxPlayers) return sendError(session, 'players_missing', 'Le salon doit être complet avant le lancement.');
  if (room.playerIds.some(id => !sessions.get(id)?.ready)) return sendError(session, 'players_not_ready', 'Tous les joueurs doivent être prêts.');
  const mode = MODES[room.mode];
  if (!mode.ffa && (countTeam(room, 0) !== mode.players / 2 || countTeam(room, 1) !== mode.players / 2)) {
    return sendError(session, 'teams_unbalanced', 'Les équipes doivent être équilibrées avant le lancement.');
  }
  const startedAt = now();
  room.phase = 'playing';
  room.match = {
    startedAt, endsAt: startedAt + mode.seconds * 1000, goal: mode.goal,
    teamScores: [0, 0], players: new Map(room.playerIds.map(id => [id, makeMatchPlayer(room, sessions.get(id), startedAt)])),
    mapBoxes: buildMapCollisionBoxes(room.mapIndex),
  };
  broadcastRoom(room);
  broadcastMatchState(room, 'matchStart');
}
function endRoomMatch(room, reason = 'completed', forced = null) {
  if (!room?.match) return;
  const state = matchState(room);
  const mode = MODES[room.mode];
  let winnerTeam = null, winnerId = null, draw = false;
  if (forced) {
    winnerTeam = forced.winnerTeam ?? null;
    winnerId = forced.winnerId ?? null;
    draw = Boolean(forced.draw);
  } else if (mode.ffa) {
    const ranked = [...room.match.players.values()].sort((a, b) => b.level - a.level || b.kills - a.kills);
    if (ranked.length > 1 && ranked[0].level === ranked[1].level && ranked[0].kills === ranked[1].kills) draw = true;
    else winnerId = ranked[0]?.id ?? null;
  } else if (room.match.teamScores[0] === room.match.teamScores[1]) draw = true;
  else winnerTeam = room.match.teamScores[0] > room.match.teamScores[1] ? 0 : 1;
  const result = { type: 'matchEnded', ...state, reason, winnerTeam, winnerId, draw };
  for (const id of room.playerIds) send(sessions.get(id)?.socket, result);
  room.match = null;
  room.phase = 'lobby';
  for (const id of room.playerIds) {
    const player = sessions.get(id);
    if (player) player.ready = false;
  }
  broadcastRoom(room);
}
function removePlayerFromRoom(session, notify = true) {
  if (!session.roomCode) return;
  const oldRoomCode = session.roomCode;
  const room = rooms.get(oldRoomCode);
  if (room?.phase === 'playing') endRoomMatch(room, 'player_left');
  session.roomCode = null;
  session.ready = false;
  session.team = null;
  if (!room) {
    if (notify) send(session.socket, { type: 'roomLeft' });
    return;
  }
  room.playerIds = room.playerIds.filter(id => id !== session.id);
  if (room.playerIds.length === 0) rooms.delete(oldRoomCode);
  else {
    if (room.hostId === session.id) room.hostId = room.playerIds[0];
    broadcastRoom(room);
  }
  if (notify) send(session.socket, { type: 'roomLeft' });
}
function createRoom(session, mode, mapIndex) {
  if (session.roomCode) return sendError(session, 'already_in_room', 'Quitte ton salon avant d’en créer un autre.');
  if (!Object.hasOwn(MODES, mode) || !validMapIndex(mapIndex)) return sendError(session, 'invalid_options', 'Mode ou carte invalide.');
  const code = newRoomCode();
  const room = { code, mode, mapIndex, visibility: 'private', hostId: session.id, maxPlayers: MODES[mode].players, phase: 'lobby', playerIds: [], match: null };
  rooms.set(code, room);
  attachPlayer(room, session);
  broadcastRoom(room);
}
function joinRoom(session, rawCode) {
  if (session.roomCode) return sendError(session, 'already_in_room', 'Quitte ton salon actuel avant d’en rejoindre un autre.');
  const code = String(rawCode ?? '').trim().toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{8}$/.test(code)) return sendError(session, 'invalid_code', 'Le code doit contenir huit caractères.');
  const room = rooms.get(code);
  if (!room || room.phase !== 'lobby') return sendError(session, 'room_not_found', 'Salon introuvable ou déjà fermé.');
  if (room.playerIds.length >= room.maxPlayers) return sendError(session, 'room_full', 'Ce salon est complet.');
  attachPlayer(room, session);
  broadcastRoom(room);
}
function handleRoomOptions(session, message) {
  const room = rooms.get(session.roomCode);
  if (!room) return sendError(session, 'not_in_room', 'Tu n’es pas dans un salon.');
  if (room.hostId !== session.id) return sendError(session, 'host_only', 'Seul l’hôte peut modifier le mode et la carte.');
  if (room.phase !== 'lobby') return sendError(session, 'room_locked', 'Les options du salon sont verrouillées.');
  const mode = message.mode;
  const mapIndex = message.mapIndex;
  if (!Object.hasOwn(MODES, mode) || !validMapIndex(mapIndex) || room.playerIds.length > MODES[mode].players) {
    return sendError(session, 'invalid_options', 'Options invalides ou capacité insuffisante pour ce mode.');
  }
  room.mode = mode;
  room.mapIndex = mapIndex;
  room.maxPlayers = MODES[mode].players;
  for (const id of room.playerIds) sessions.get(id).ready = false;
  rebalanceTeams(room);
  broadcastRoom(room);
}
function acceptLoadout(session, value) {
  const loadout = validLoadout(value);
  if (!loadout) return false;
  session.loadout = loadout;
  return true;
}

function buildMapCollisionBoxes(index) {
  const boxes = [];
  const add = (x, z, w, h, d, y = h / 2) => boxes.push({ minX:x-w/2, maxX:x+w/2, minY:y-h/2, maxY:y+h/2, minZ:z-d/2, maxZ:z+d/2 });
  for (const [x,z,w,d] of [[0,-41.7,84,1.2],[0,41.7,84,1.2],[-41.7,0,1.2,84],[41.7,0,1.2,84]]) add(x,z,w,8,d);
  for (const obstacle of MAP_LAYOUT_LIST[index] || []) add(obstacle.x, obstacle.z, obstacle.w, obstacle.h, obstacle.d, obstacle.y);
  return boxes;
}
function rayBoxDistance(origin, direction, box) {
  let near = 0, far = Infinity;
  for (const axis of ['x','y','z']) {
    const component = direction[axis], value = origin[axis];
    const min = box[`min${axis.toUpperCase()}`], max = box[`max${axis.toUpperCase()}`];
    if (Math.abs(component) < 1e-7) { if (value < min || value > max) return Infinity; continue; }
    let a = (min-value)/component, b = (max-value)/component;
    if (a>b) [a,b] = [b,a];
    near = Math.max(near,a); far = Math.min(far,b);
    if (far < near) return Infinity;
  }
  return far >= 0 ? Math.max(0,near) : Infinity;
}
function firstWorldHit(room, origin, direction, maxRange) {
  let nearest = maxRange;
  for (const box of room.match.mapBoxes) nearest = Math.min(nearest, rayBoxDistance(origin,direction,box));
  return nearest;
}
function directionFor(yaw, pitch) {
  const c = Math.cos(pitch);
  return { x:-Math.sin(yaw)*c, y:Math.sin(pitch), z:-Math.cos(yaw)*c };
}
function raySphereDistance(origin, direction, center, radius, maxRange) {
  const ox = origin.x - center.x, oy = origin.y - center.y, oz = origin.z - center.z;
  const b = ox * direction.x + oy * direction.y + oz * direction.z;
  const c = ox * ox + oy * oy + oz * oz - radius * radius;
  const discriminant = b * b - c;
  if (discriminant < 0) return Infinity;
  const root = Math.sqrt(discriminant);
  const near = -b - root, far = -b + root;
  const distance = near >= 0 ? near : far;
  return distance >= 0 && distance <= maxRange ? distance : Infinity;
}
function playerHitDistance(origin, direction, target, maxRange) {
  const radius = 0.42;
  const bottom = target.y + (target.sliding ? 0.30 : 0.38);
  const top = target.y + (target.sliding ? 0.93 : 1.42);
  const ox = origin.x - target.x, oz = origin.z - target.z;
  const a = direction.x * direction.x + direction.z * direction.z;
  const b = ox * direction.x + oz * direction.z;
  const c = ox * ox + oz * oz - radius * radius;
  const discriminant = b * b - a * c;
  let distance = Infinity;
  if (a > 1e-8 && discriminant >= 0) {
    const root = Math.sqrt(discriminant);
    for (const candidate of [(-b - root) / a, (-b + root) / a]) {
      const y = origin.y + direction.y * candidate;
      if (candidate >= 0 && candidate <= maxRange && y >= bottom && y <= top) distance = Math.min(distance, candidate);
    }
  }
  for (const centerY of [bottom, top]) {
    distance = Math.min(distance, raySphereDistance(origin, direction, { x: target.x, y: centerY, z: target.z }, radius, maxRange));
  }
  if (!Number.isFinite(distance)) return null;
  const hitY = origin.y + direction.y * distance;
  return { distance, y: hitY, headshot: hitY > target.y + (target.sliding ? 0.92 : 1.28) };
}
function normalizedDirection(player, spread = 0) {
  const forward = directionFor(player.yaw,player.pitch);
  if (spread <= 0) return forward;
  const right = { x:Math.cos(player.yaw), y:0, z:-Math.sin(player.yaw) };
  const up = { x:-Math.sin(player.yaw)*Math.sin(player.pitch), y:Math.cos(player.pitch), z:-Math.cos(player.yaw)*Math.sin(player.pitch) };
  const factor = spread*(Math.random()-.5)*2;
  const factor2 = spread*(Math.random()-.5)*2;
  const x=forward.x+right.x*factor+up.x*factor2, y=forward.y+right.y*factor+up.y*factor2, z=forward.z+right.z*factor+up.z*factor2;
  const length=Math.hypot(x,y,z)||1;
  return {x:x/length,y:y/length,z:z/length};
}
function positionBlocked(room, x, y, z) {
  for (const box of room.match.mapBoxes) {
    if (y + 1.8 <= box.minY + 0.02 || y >= box.maxY - 0.02) continue;
    if (x + 0.37 > box.minX && x - 0.37 < box.maxX && z + 0.37 > box.minZ && z - 0.37 < box.maxZ) return true;
  }
  return false;
}
function updatePlayerPosition(session, message) {
  const room = rooms.get(session.roomCode), matchPlayer = room?.match?.players.get(session.id);
  if (!room || room.phase !== 'playing' || !matchPlayer || !matchPlayer.alive) return;
  const {x,y,z,yaw,pitch} = message;
  if (![x,y,z,yaw,pitch].every(Number.isFinite) || Math.abs(x)>39 || Math.abs(z)>39 || y<0 || y>14 || Math.abs(pitch)>1.49 || positionBlocked(room,x,y,z)) return;
  const time=now(), elapsed=Math.max(.025,(time-matchPlayer.lastStateAt)/1000);
  const distance=Math.hypot(x-matchPlayer.x,z-matchPlayer.z,y-matchPlayer.y);
  if (distance>20*elapsed+1.7) return;
  matchPlayer.x=x; matchPlayer.y=y; matchPlayer.z=z;
  matchPlayer.yaw=((yaw+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;
  matchPlayer.pitch=pitch;
  matchPlayer.sliding=Boolean(message.sliding);
  matchPlayer.lastStateAt=time;
  if (!MODES[room.mode].ffa && Number.isInteger(message.slot) && message.slot>=0 && message.slot<4) {
    matchPlayer.slot=message.slot;
    matchPlayer.weapon=matchPlayer.loadout[matchPlayer.slot];
  }
}
function respawnMatchPlayer(room, player) {
  const spawn=teamSpawn(room,player);
  Object.assign(player,spawn,{health:100,alive:true,sliding:false,respawnAt:0,dashReadyAt:{},dashUsed:{},lastAttackerId:null,lastStateAt:now()});
  if (MODES[room.mode].ffa) {
    player.weapon=Math.min(player.level,WEAPONS.length-1);
    player.ammo[player.weapon]=createWeaponRuntime(player.weapon);
  }
  broadcastMatchEvent(room,{event:'respawn',playerId:player.id});
}
function finishIfAtGoal(room, winner = null) {
  const mode=MODES[room.mode];
  if (mode.ffa) {
    if (winner && winner.level>=mode.goal) endRoomMatch(room,'goal',{winnerId:winner.id});
  } else if (room.match.teamScores[0]>=mode.goal || room.match.teamScores[1]>=mode.goal) {
    endRoomMatch(room,'goal',{winnerTeam:room.match.teamScores[0]>room.match.teamScores[1]?0:1});
  }
}
function fireWeapon(session, secondary = false, yaw = null, pitch = null) {
  const room=rooms.get(session.roomCode), match=room?.match, shooter=match?.players.get(session.id);
  if (!room || room.phase!=='playing' || !shooter || !shooter.alive) return;
  if (Number.isFinite(yaw) && Number.isFinite(pitch) && Math.abs(pitch) <= 1.49) {
    shooter.yaw = ((yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    shooter.pitch = pitch;
  }
  const shotWeaponIndex=shooter.weapon;
  const weapon=WEAPONS[shotWeaponIndex], runtime=shooter.ammo[shotWeaponIndex];
  if (!weapon || !runtime) return;
  const time=now();
  if (runtime.reloadUntil>time || runtime.magazine<=0) return;
  if (secondary) {
    if (weapon.dash || !weapon.secondary || runtime.specialUntil>time) return;
    runtime.specialUntil=time+weapon.secondaryCooldown*1000;
  } else if (time-runtime.lastShotAt<weapon.rate*1000*.88) return;
  if (!secondary) runtime.lastShotAt=time;
  runtime.magazine--;
  const damage=secondary?weapon.secondary:weapon.damage;
  if (!damage) return;
  const origin={x:shooter.x,y:shooter.y+1.64-(shooter.sliding?0.48:0),z:shooter.z};
  let closestEndpoint={x:origin.x,y:origin.y,z:origin.z};
  let closestDistance=weapon.range;
  const damageByPlayer=new Map();
  const headshotByPlayer=new Map();
  let pelletHits=0;
  const pelletCount=secondary?1:weapon.pellets;
  for (let pellet=0;pellet<pelletCount;pellet++) {
    const direction=normalizedDirection(shooter,secondary?0:weapon.spread);
    const wallDistance=firstWorldHit(room,origin,direction,weapon.range);
    let hitPlayer=null, hitData=null;
    for (const target of match.players.values()) {
      if (target.id===shooter.id || !target.alive || (!MODES[room.mode].ffa && target.team===shooter.team)) continue;
      const hit=playerHitDistance(origin,direction,target,Math.min(weapon.range,wallDistance));
      if (hit && (!hitData || hit.distance<hitData.distance)) { hitPlayer=target; hitData=hit; }
    }
    const distance=hitData?.distance ?? wallDistance;
    if (distance<closestDistance) {
      closestDistance=distance;
      closestEndpoint={x:origin.x+direction.x*distance,y:origin.y+direction.y*distance,z:origin.z+direction.z*distance};
    }
    if (!hitPlayer) continue;
    pelletHits++;
    const dealt=damage*(hitData.headshot?1.35:1);
    damageByPlayer.set(hitPlayer.id,(damageByPlayer.get(hitPlayer.id)||0)+dealt);
    if (hitData.headshot) headshotByPlayer.set(hitPlayer.id,true);
  }
  let primaryTarget=null, totalDamage=0, headshot=false, killed=false;
  for (const [targetId,dealt] of damageByPlayer) {
    const target=match.players.get(targetId);
    if (!target?.alive) continue;
    target.health=Math.max(0,target.health-dealt);
    target.lastAttackerId=shooter.id;
    if (!primaryTarget || target.health===0) { primaryTarget=target; totalDamage=Math.round(dealt); headshot=Boolean(headshotByPlayer.get(targetId)); }
    if (target.health===0) {
      target.alive=false; target.deaths++; target.respawnAt=time+2000; target.lastAttackerId=shooter.id;
      shooter.kills++;
      if (MODES[room.mode].ffa) {
        shooter.level++;
        shooter.weapon=Math.min(shooter.level,WEAPONS.length-1);
        if (shooter.level<WEAPONS.length) shooter.ammo[shooter.weapon]=createWeaponRuntime(shooter.weapon);
      } else room.match.teamScores[shooter.team]++;
      primaryTarget=target; totalDamage=Math.round(dealt); headshot=Boolean(headshotByPlayer.get(targetId)); killed=true;
    }
  }
  broadcastMatchEvent(room,{
    event:'shot',shooterId:shooter.id,weaponIndex:shotWeaponIndex,secondary,
    origin,endpoint:closestEndpoint,hitPlayerId:primaryTarget?.id||null,
    damage:totalDamage,pelletsHit:pelletHits,headshot,killed,
  });
  finishIfAtGoal(room,shooter);
  if (room.match) broadcastMatchState(room);
}
function distanceToSegmentSquared(px, py, pz, ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const lengthSq = dx * dx + dy * dy + dz * dz;
  const t = lengthSq > 1e-8 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / lengthSq)) : 0;
  const nearestX = ax + dx * t, nearestY = ay + dy * t, nearestZ = az + dz * t;
  return (px - nearestX) ** 2 + (py - nearestY) ** 2 + (pz - nearestZ) ** 2;
}
function rejectDash(session, remaining = 0, used = false, weaponIndex = null) {
  send(session.socket, { type: 'matchEvent', event: 'dashRejected', remaining, used, weaponIndex });
}
function requestDash(session, message) {
  const room = rooms.get(session.roomCode), match = room?.match, shooter = match?.players.get(session.id);
  if (!room || room.phase !== 'playing' || !shooter?.alive) return;
  const weaponIndex = shooter.weapon, ability = WEAPONS[weaponIndex]?.dash;
  if (!ability) return rejectDash(session, 0, false, weaponIndex);
  const time = now(), remaining = Math.max(0, ((shooter.dashReadyAt[weaponIndex] || 0) - time) / 1000);
  if ((ability.once && shooter.dashUsed[weaponIndex]) || remaining > 0.02) return rejectDash(session, remaining, Boolean(shooter.dashUsed[weaponIndex]), weaponIndex);
  let dx = Number(message?.x), dy = Number(message?.y), dz = Number(message?.z);
  let length = Math.hypot(dx, dy, dz);
  if (!Number.isFinite(length) || length < 0.5 || length > 1.5) {
    const facing = directionFor(shooter.yaw, shooter.pitch);
    dx = facing.x; dy = facing.y; dz = facing.z; length = 1;
  }
  dx /= length; dy /= length; dz /= length;
  shooter.dashReadyAt[weaponIndex] = time + ability.cooldown * 1000;
  if (ability.once) shooter.dashUsed[weaponIndex] = true;
  broadcastMatchEvent(room, { event: 'dashStart', playerId: shooter.id, weaponIndex, x: shooter.x, y: shooter.y, z: shooter.z, dx, dy, dz, duration: ability.duration });
  if (ability.damage > 0) {
    const origin = { x: shooter.x, y: shooter.y + 0.9, z: shooter.z };
    const direction = { x: dx, y: dy, z: dz };
    let maxDistance = Math.min(ability.distance, firstWorldHit(room, origin, direction, ability.distance));
    if (dy < -0.001) maxDistance = Math.min(maxDistance, origin.y / -dy);
    const endX = origin.x + dx * maxDistance, endY = origin.y + dy * maxDistance, endZ = origin.z + dz * maxDistance;
    for (const target of match.players.values()) {
      if (target.id === shooter.id || !target.alive || (!MODES[room.mode].ffa && target.team === shooter.team)) continue;
      if (distanceToSegmentSquared(target.x, target.y + 0.9, target.z, origin.x, origin.y, origin.z, endX, endY, endZ) > (ability.hitRadius + 0.42) ** 2) continue;
      target.health = Math.max(0, target.health - ability.damage);
      target.lastAttackerId = shooter.id;
      const killed = target.health === 0;
      if (killed) {
        target.alive = false; target.deaths++; target.respawnAt = time + 2000;
        shooter.kills++;
        if (MODES[room.mode].ffa) {
          shooter.level++;
          shooter.weapon = Math.min(shooter.level, WEAPONS.length - 1);
          if (shooter.level < WEAPONS.length) shooter.ammo[shooter.weapon] = createWeaponRuntime(shooter.weapon);
        } else match.teamScores[shooter.team]++;
      }
      broadcastMatchEvent(room, { event: 'dashHit', shooterId: shooter.id, targetId: target.id, targetName: target.name, x: target.x, y: target.y + 0.9, z: target.z, damage: ability.damage, killed, weaponIndex });
    }
  }
  finishIfAtGoal(room, shooter);
  if (room.match) broadcastMatchState(room);
}
function startReload(session) {
  const room=rooms.get(session.roomCode), player=room?.match?.players.get(session.id);
  if (!room || room.phase!=='playing' || !player?.alive) return;
  const weapon=WEAPONS[player.weapon], runtime=player.ammo[player.weapon];
  if (!weapon || !runtime || runtime.reloadUntil>now() || runtime.magazine>=weapon.magazine || runtime.reserve<=0) return;
  runtime.reloadUntil=now()+weapon.reload*1000;
}
function handleMessage(session, raw) {
  if (raw.length>8192) return sendError(session,'message_too_large','Message trop volumineux.');
  let message;
  try { message=JSON.parse(raw.toString()); } catch { return sendError(session,'invalid_json','Message JSON invalide.'); }
  if (!message || typeof message!=='object' || Array.isArray(message) || typeof message.type!=='string') return sendError(session,'invalid_message','Format de message invalide.');
  if (!session.hello) {
    if (message.type!=='hello') return sendError(session,'hello_required','La première commande doit être hello.');
    session.hello=true; session.name=cleanName(message.name);
    send(session.socket,{type:'welcome',playerId:session.id,serverTime:now()});
    return;
  }
  switch (message.type) {
    case 'createRoom': createRoom(session,message.mode,message.mapIndex); break;
    case 'joinRoom': joinRoom(session,message.code); break;
    case 'leaveRoom': removePlayerFromRoom(session); break;
    case 'setReady': {
      const room=rooms.get(session.roomCode);
      if (!room) return sendError(session,'not_in_room','Tu n’es pas dans un salon.');
      if (room.phase!=='lobby') return sendError(session,'room_locked','La partie a déjà commencé.');
      if (message.loadout!==undefined && !acceptLoadout(session,message.loadout)) return sendError(session,'invalid_loadout','Équipement invalide.');
      session.ready=Boolean(message.ready); broadcastRoom(room); break;
    }
    case 'setLoadout': {
      const room=rooms.get(session.roomCode);
      if (!room || room.phase!=='lobby') return sendError(session,'not_in_lobby','Équipement modifiable uniquement dans le salon.');
      if (!acceptLoadout(session,message.loadout)) return sendError(session,'invalid_loadout','Équipement invalide.');
      break;
    }
    case 'chooseTeam': {
      const room=rooms.get(session.roomCode), team=message.team;
      if (!room || room.phase!=='lobby') return sendError(session,'not_in_lobby','Équipe modifiable uniquement dans le salon.');
      if (room.mode==='gun' || (team!==0 && team!==1)) return sendError(session,'invalid_team','Équipe invalide pour ce mode.');
      if (session.team!==team && countTeam(room,team)>=room.maxPlayers/2) return sendError(session,'team_full','Cette équipe est complète.');
      session.team=team; session.ready=false; broadcastRoom(room); break;
    }
    case 'setRoomOptions': handleRoomOptions(session,message); break;
    case 'startMatch': startRoomMatch(session); break;
    case 'playerState': updatePlayerPosition(session,message); break;
    case 'selectWeapon': {
      const room=rooms.get(session.roomCode), player=room?.match?.players.get(session.id);
      const slot=message.slot;
      if (!room || room.phase!=='playing' || !player || MODES[room.mode].ffa || !Number.isInteger(slot) || slot<0 || slot>=player.loadout.length) break;
      player.slot=slot; player.weapon=player.loadout[slot];
      break;
    }
    case 'fire': fireWeapon(session, Boolean(message.secondary), message.yaw, message.pitch); break;
    case 'dash': requestDash(session, message); break;
    case 'reload': startReload(session); break;
    default: sendError(session,'unknown_command','Commande inconnue par le serveur de jeu.');
  }
}
const httpServer=createServer((request,response)=>{
  if (request.method==='GET' && request.url==='/health') {
    response.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});
    response.end(JSON.stringify({ok:true,service:'tilt-match-server',connectedPlayers:sessions.size,activeRooms:rooms.size})); return;
  }
  response.writeHead(404,{'content-type':'application/json; charset=utf-8'}); response.end(JSON.stringify({error:'not_found'}));
});
const webSocketServer=new WebSocketServer({noServer:true,maxPayload:8192,perMessageDeflate:false});
httpServer.on('upgrade',(request,socket,head)=>{
  let pathname='';
  try { pathname=new URL(request.url||'/',`http://${request.headers.host||'localhost'}`).pathname; } catch { socket.destroy(); return; }
  if (pathname!=='/ws') { socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n'); socket.destroy(); return; }
  const origin=request.headers.origin;
  const originAllowed=process.env.NODE_ENV==='production'?Boolean(origin&&ALLOWED_ORIGINS.has(origin)):(!origin||ALLOWED_ORIGINS.size===0||ALLOWED_ORIGINS.has(origin));
  if (!originAllowed) { socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); socket.destroy(); return; }
  webSocketServer.handleUpgrade(request,socket,head,webSocket=>webSocketServer.emit('connection',webSocket,request));
});
webSocketServer.on('connection',socket=>{
  const session={id:randomUUID(),socket,name:'Joueur',team:null,ready:false,roomCode:null,hello:false,loadout:[0,1,2,3],isAlive:true,messageWindow:now(),messageCount:0};
  sessions.set(session.id,session); sessionsBySocket.set(socket,session);
  const helloTimeout=setTimeout(()=>{if(!session.hello)socket.close(1008,'hello required');},8000);
  socket.on('pong',()=>{session.isAlive=true;});
  socket.on('message',raw=>{
    const time=now();
    if(time-session.messageWindow>=1000){session.messageWindow=time;session.messageCount=0;}
    if(++session.messageCount>40){socket.close(1008,'rate limit');return;}
    handleMessage(session,raw);
    if(session.hello)clearTimeout(helloTimeout);
  });
  socket.on('close',()=>{clearTimeout(helloTimeout);removePlayerFromRoom(session,false);sessions.delete(session.id);});
  socket.on('error',()=>{});
});
const matchTicker=setInterval(()=>{
  const time=now();
  for(const room of rooms.values()){
    if(room.phase!=='playing'||!room.match)continue;
    for(const player of room.match.players.values()){
      if(!player.alive && player.respawnAt>0 && player.respawnAt<=time) respawnMatchPlayer(room,player);
      const runtime=player.ammo[player.weapon];
      if(runtime?.reloadUntil && runtime.reloadUntil<=time){
        const weapon=WEAPONS[player.weapon], amount=Math.min(weapon.magazine-runtime.magazine,runtime.reserve);
        runtime.magazine+=amount; runtime.reserve-=amount; runtime.reloadUntil=0;
      }
    }
    if(!room.match)continue;
    if(room.match.endsAt<=time) endRoomMatch(room,'time');
    else broadcastMatchState(room);
  }
},50);
const heartbeat=setInterval(()=>{
  for(const socket of webSocketServer.clients){
    if(socket.readyState!==WebSocket.OPEN)continue;
    const session=sessionsBySocket.get(socket);
    if(session&&!session.isAlive){socket.terminate();continue;}
    if(session)session.isAlive=false;
    socket.ping();
  }
},25000);
httpServer.listen(PORT,'0.0.0.0',()=>console.log(`TiLt match server listening on :${PORT}`));
function shutdown(){
  clearInterval(heartbeat); clearInterval(matchTicker);
  for(const socket of webSocketServer.clients)socket.close(1001,'server shutdown');
  httpServer.close(()=>process.exit(0));
  setTimeout(()=>process.exit(1),5000).unref();
}
process.on('SIGINT',shutdown); process.on('SIGTERM',shutdown);
