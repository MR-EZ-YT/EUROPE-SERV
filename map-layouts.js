const piece = (x, z, w, h, d, accent = false, y = h / 2) => Object.freeze({ x, z, w, h, d, accent, y });
const layout = (...pieces) => Object.freeze(pieces);

// Shared ground-plan geometry. Each entry is a separate playable layout; y is the box center.
export const MAP_LAYOUTS = Object.freeze({
  ville: layout(
    piece(-13, 0, 3, 3.6, 25), piece(13, 0, 3, 3.6, 25),
    piece(0, -12, 11, 2.4, 2.5, true), piece(0, 12, 11, 2.4, 2.5, true),
    piece(-23, -18, 5, 2.8, 4), piece(22, -17, 6, 2.8, 4, true),
    piece(-22, 17, 6, 2.8, 4, true), piece(23, 18, 5, 2.8, 4),
  ),
  yard: layout(
    piece(-20, -15, 8, 3.2, 5), piece(-8, -14, 5, 2.5, 5, true), piece(8, -15, 8, 4, 4), piece(21, -12, 6, 2.8, 6, true),
    piece(-17, 0, 5, 2.2, 10, true), piece(0, 4, 7, 3.2, 6), piece(18, 1, 5, 3.6, 9, true),
    piece(-21, 15, 7, 3, 5, true), piece(-7, 18, 6, 2.5, 5), piece(10, 14, 8, 3.4, 5, true), piece(23, 18, 5, 2.2, 5),
  ),
  base: layout(
    piece(-16, 0, 3.4, 4.4, 27, true), piece(16, 0, 3.4, 4.4, 27, true),
    piece(-7, -13, 16, 3.2, 3.4), piece(7, -13, 16, 3.2, 3.4),
    piece(-7, 13, 16, 3.2, 3.4), piece(7, 13, 16, 3.2, 3.4),
    piece(0, 0, 5, 2.8, 7, true), piece(-24, 0, 4, 3.4, 8), piece(24, 0, 4, 3.4, 8, true),
  ),
  core: layout(
    piece(-18, 0, 3.2, 4.3, 22, true), piece(18, 0, 3.2, 4.3, 22, true),
    piece(0, -17, 14, 3, 3.2, true), piece(0, 17, 14, 3, 3.2, true),
    piece(-8, -7, 8, 2.4, 3), piece(8, -7, 8, 2.4, 3, true),
    piece(-8, 7, 8, 2.4, 3, true), piece(8, 7, 8, 2.4, 3), piece(0, 0, 4.5, 5.6, 4.5, true),
  ),
  dock: layout(
    piece(0, -18, 28, 0.65, 5, true, 0.325), piece(0, 18, 28, 0.65, 5, true, 0.325),
    piece(-15, -4, 5, 0.5, 17, false, 0.25), piece(15, 4, 5, 0.5, 17, false, 0.25),
    piece(-23, 0, 4, 2.8, 8, true), piece(23, 0, 4, 2.8, 8, true),
    piece(0, -7, 5, 2.1, 4), piece(0, 7, 5, 2.1, 4),
  ),
  ruins: layout(
    piece(-19, -14, 9, 2.1, 3.2), piece(-8, -19, 5, 3.8, 4.5, true), piece(8, -16, 10, 2.6, 3),
    piece(19, -8, 4, 3.8, 11, true), piece(-17, 4, 5, 3.1, 8, true), piece(-5, 11, 11, 2.2, 3),
    piece(9, 8, 4, 4.1, 10, true), piece(20, 17, 8, 2.4, 3.4), piece(0, 0, 5, 4.8, 5, true),
  ),
  orbital: layout(
    piece(0, -20, 10, 2.2, 3, true), piece(15, -14, 4, 3.2, 9), piece(20, 0, 3, 2.2, 10, true),
    piece(14, 14, 9, 3.2, 4), piece(0, 20, 10, 2.2, 3, true), piece(-14, 14, 9, 3.2, 4),
    piece(-20, 0, 3, 2.2, 10, true), piece(-14, -14, 4, 3.2, 9), piece(0, 0, 5, 3.8, 5, true),
  ),
  harbor: layout(
    piece(-17, -17, 12, 3.7, 5, true), piece(1, -17, 18, 3.7, 5), piece(20, -17, 10, 3.7, 5, true),
    piece(-22, -4, 8, 3.2, 5), piece(-7, -4, 12, 3.2, 5, true), piece(12, -4, 15, 3.2, 5),
    piece(-16, 10, 14, 3.7, 5, true), piece(4, 10, 12, 3.7, 5), piece(21, 17, 9, 3.7, 5, true),
  ),
  cave: layout(
    piece(-18, -17, 8, 4.8, 7, true), piece(-5, -20, 5, 3.7, 6), piece(12, -17, 11, 5.1, 8, true),
    piece(-22, -2, 6, 3.3, 9), piece(-9, -3, 7, 5.4, 7, true), piece(8, 0, 10, 3.6, 6), piece(22, 3, 5, 4.6, 10, true),
    piece(-15, 15, 12, 4.2, 6), piece(2, 17, 7, 5, 8, true), piece(18, 18, 8, 3.5, 5),
  ),
  factory: layout(
    piece(-19, 0, 4, 3, 28, true), piece(-7, 0, 5, 2.4, 22), piece(7, 0, 5, 2.4, 22, true), piece(19, 0, 4, 3, 28),
    piece(-13, -13, 8, 2.5, 3), piece(0, -15, 8, 3.4, 3, true), piece(13, -13, 8, 2.5, 3),
    piece(-13, 13, 8, 2.5, 3, true), piece(0, 15, 8, 3.4, 3), piece(13, 13, 8, 2.5, 3, true),
  ),
  temple: layout(
    piece(0, 0, 8, 1, 8, true, 0.5), piece(0, 0, 4, 4.8, 4),
    piece(-12, -12, 3, 5.2, 3, true), piece(12, -12, 3, 5.2, 3, true), piece(-12, 12, 3, 5.2, 3, true), piece(12, 12, 3, 5.2, 3, true),
    piece(0, -21, 18, 2.8, 3), piece(-21, 0, 3, 2.8, 18), piece(21, 0, 3, 2.8, 18),
  ),
  grid: layout(
    piece(-18, -17, 3, 2.7, 14), piece(-5, -17, 3, 2.7, 14, true), piece(10, -17, 3, 2.7, 14),
    piece(-12, -7, 14, 2.7, 3, true), piece(7, -7, 17, 2.7, 3),
    piece(-19, 4, 17, 2.7, 3), piece(2, 4, 14, 2.7, 3, true),
    piece(-8, 16, 3, 2.7, 11), piece(7, 16, 3, 2.7, 11, true), piece(22, 16, 3, 2.7, 11),
  ),
  peak: layout(
    piece(-23, -16, 8, 3.8, 5, true), piece(-12, -9, 8, 4.5, 5), piece(0, -2, 9, 5.2, 5, true),
    piece(12, 5, 8, 4.4, 5), piece(23, 12, 8, 3.8, 5, true),
    piece(-20, 13, 5, 2.7, 8), piece(19, -16, 5, 2.7, 8), piece(0, 17, 10, 2.5, 3, true),
  ),
  lab: layout(
    piece(-17, -15, 3, 3.4, 15, true), piece(-17, 12, 3, 3.4, 12), piece(17, -12, 3, 3.4, 12), piece(17, 15, 3, 3.4, 15, true),
    piece(-7, -10, 16, 2.4, 3), piece(8, -10, 14, 2.4, 3, true),
    piece(-8, 10, 15, 2.4, 3, true), piece(8, 10, 14, 2.4, 3), piece(0, 0, 4, 4.2, 8),
  ),
  arena: layout(
    piece(0, -22, 14, 3, 4, true), piece(19, -15, 4, 3, 10), piece(22, 0, 4, 3, 13, true),
    piece(19, 15, 4, 3, 10), piece(0, 22, 14, 3, 4, true), piece(-19, 15, 4, 3, 10),
    piece(-22, 0, 4, 3, 13, true), piece(-19, -15, 4, 3, 10), piece(0, 0, 6, 1.2, 6, true, 0.6),
  ),
  reactor: layout(
    piece(0, 0, 4.2, 5.4, 4.2, true), piece(-7, -7, 3.4, 3.4, 3.4), piece(7, -7, 3.4, 3.4, 3.4, true),
    piece(-7, 7, 3.4, 3.4, 3.4, true), piece(7, 7, 3.4, 3.4, 3.4),
    piece(-16, 0, 3.2, 4.4, 12, true), piece(16, 0, 3.2, 4.4, 12, true),
    piece(0, -18, 12, 2.5, 3, true), piece(0, 18, 12, 2.5, 3, true), piece(-22, -9, 5, 2.2, 3), piece(22, 9, 5, 2.2, 3),
  ),
  citadel: layout(
    piece(-18, -13, 3.6, 5, 8, true), piece(-18, 13, 3.6, 5, 8, true), piece(18, -13, 3.6, 5, 8, true), piece(18, 13, 3.6, 5, 8, true),
    piece(-13, -18, 8, 5, 3.6, true), piece(13, -18, 8, 5, 3.6, true), piece(-13, 18, 8, 5, 3.6, true), piece(13, 18, 8, 5, 3.6, true),
    piece(-8, -8, 4.2, 3.2, 4.2), piece(-8, 8, 4.2, 3.2, 4.2, true), piece(8, -8, 4.2, 3.2, 4.2, true), piece(8, 8, 4.2, 3.2, 4.2),
    piece(-25, -24, 3.5, 6.5, 3.5, true), piece(25, -24, 3.5, 6.5, 3.5, true), piece(-25, 24, 3.5, 6.5, 3.5, true), piece(25, 24, 3.5, 6.5, 3.5, true),
  ),
  metro: layout(
    piece(-12, -10, 12, 3.2, 4.2), piece(12, -10, 12, 3.2, 4.2, true), piece(-12, 10, 12, 3.2, 4.2), piece(12, 10, 12, 3.2, 4.2, true),
    piece(-2, -14.3, 8, 1.1, 1.2, true), piece(18, -14.3, 8, 1.1, 1.2), piece(-2, 14.3, 8, 1.1, 1.2, true), piece(18, 14.3, 8, 1.1, 1.2),
    piece(-23, 0, 3, 3.6, 10, true), piece(23, 0, 3, 3.6, 10, true), piece(-8, 0, 3, 2.1, 3), piece(8, 0, 3, 2.1, 3, true),
  ),
  spire: layout(
    piece(-16, 0, 8, 0.7, 8, true, 0.35), piece(0, 0, 10, 1.1, 10, true, 0.55), piece(16, 0, 8, 0.7, 8, true, 0.35),
    piece(-16, 0, 2.2, 4.6, 2.2), piece(0, 0, 2.8, 6.2, 2.8, true), piece(16, 0, 2.2, 4.6, 2.2),
    piece(-25, 0, 2.4, 0.35, 5.2, false, 0.175), piece(-22, 0, 2.4, 0.35, 5.2, false, 0.175), piece(22, 0, 2.4, 0.35, 5.2, false, 0.175), piece(25, 0, 2.4, 0.35, 5.2, false, 0.175),
    piece(-8, -12, 4.5, 2.5, 3, true), piece(8, 12, 4.5, 2.5, 3, true),
  ),
  foundry: layout(
    piece(-20, -15, 9, 2.8, 3.2), piece(-8, -8, 10, 2.8, 3.2, true), piece(7, -14, 11, 2.8, 3.2), piece(20, -7, 8, 2.8, 3.2),
    piece(-19, 8, 9, 2.8, 3.2), piece(-6, 15, 10, 2.8, 3.2, true), piece(9, 7, 10, 2.8, 3.2), piece(21, 15, 7, 2.8, 3.2),
    piece(-14, 0, 10, 0.55, 5, true, 0.275), piece(14, 0, 10, 0.55, 5, true, 0.275),
    piece(0, 0, 4, 3.8, 4, true), piece(-25, 0, 3, 4.2, 8), piece(25, 0, 3, 4.2, 8),
  ),
  dunes: layout(
    piece(-20, -16, 10, 2.2, 4.2), piece(-7, -11, 11, 2.2, 4.2, true), piece(7, -16, 10, 2.2, 4.2), piece(20, -10, 9, 2.2, 4.2),
    piece(-20, 10, 9, 2.2, 4.2), piece(-7, 16, 11, 2.2, 4.2, true), piece(7, 10, 10, 2.2, 4.2), piece(20, 16, 9, 2.2, 4.2),
    piece(-15, 0, 4, 3.6, 4, true), piece(15, 0, 4, 3.6, 4, true), piece(0, -3, 7, 1.5, 2.6), piece(0, 3, 7, 1.5, 2.6, true),
    piece(-26, -4, 5, 1.7, 5), piece(26, 4, 5, 1.7, 5), piece(-25, 21, 5, 1.7, 5), piece(25, -21, 5, 1.7, 5),
  ),
});

export const MAP_LAYOUT_LIST = Object.freeze(Object.values(MAP_LAYOUTS));
