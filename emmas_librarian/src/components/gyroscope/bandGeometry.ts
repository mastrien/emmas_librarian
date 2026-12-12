import * as THREE from 'three';

/** Índices dos materiais de cada anel: 0 = cor do anel (face externa, bordas, orlas), 1 = face interna. */
export const RING_MATERIAL = 0;
export const INNER_MATERIAL = 1;

/** Largura da borda fina nas duas laterais da face interna (mesma cor da face externa), na altura da faixa. */
const INNER_BORDER = 0.035;

/** Perfil de uma face: uma reta de um ponto [raio, altura] a outro, pintada com um dos materiais. */
interface Profile {
  from: [number, number];
  to: [number, number];
  material: number;
}

// A ordem dos pontos define o lado "de fora": a normal é a tangente (dr, dy) girada para (dy, -dr). A parede interna é
// dividida em três faixas: as duas orlas finas (cor do anel) e o meio (cor do fundo).
function bandProfiles(radius: number, wall: number, height: number): Profile[] {
  const [out, inn, top] = [radius, radius - wall, height / 2];
  const rim = top - Math.min(INNER_BORDER, height / 4);
  return [
    { from: [out, -top], to: [out, top], material: RING_MATERIAL },
    { from: [inn, top], to: [inn, rim], material: RING_MATERIAL },
    { from: [inn, rim], to: [inn, -rim], material: INNER_MATERIAL },
    { from: [inn, -rim], to: [inn, -top], material: RING_MATERIAL },
    { from: [out, top], to: [inn, top], material: RING_MATERIAL },
    { from: [inn, -top], to: [out, -top], material: RING_MATERIAL },
  ];
}

// Gira a reta em torno do eixo Y e acrescenta os dois vértices de cada passo e os triângulos entre passos vizinhos.
function revolve(profile: Profile, segments: number, positions: number[], indices: number[]): void {
  const base = positions.length / 3;
  for (let s = 0; s <= segments; s++) {
    const theta = (s / segments) * Math.PI * 2;
    for (const [r, y] of [profile.from, profile.to]) positions.push(r * Math.sin(theta), y, r * Math.cos(theta));
  }
  for (let s = 0; s < segments; s++) {
    const a = base + s * 2;
    indices.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
  }
}

/**
 * Cinta circular: um cilindro oco de parede fina (raio externo `radius`, espessura `wall`, altura `height`), com o
 * eixo em Z. Cada face é um grupo com seu material, para manter as arestas vivas entre elas.
 *
 * @example createBandGeometry(1.1, 0.038, 0.52, 192)
 */
export function createBandGeometry(radius: number, wall: number, height: number, segments: number) {
  const positions: number[] = [];
  const indices: number[] = [];
  const geometry = new THREE.BufferGeometry();
  for (const profile of bandProfiles(radius, wall, height)) {
    const first = indices.length;
    revolve(profile, segments, positions, indices);
    geometry.addGroup(first, indices.length - first, profile.material);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return geometry.rotateX(Math.PI / 2);
}
