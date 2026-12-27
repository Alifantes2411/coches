// Oclusión ambiental por vértice: BVH de triángulos y rayos cortos repartidos en la semiesfera (peso coseno).
// gcc -O3 -march=native -fopenmp -shared -fPIC oclusion.c -o oclusion.so -lm
#include <math.h>
#include <stdlib.h>
#include <string.h>
typedef struct { float lo[3], hi[3]; int a, n; } Nodo;   // n > 0: hoja con n triángulos desde a; n = 0: hijos a y a+1
static const float *V; static const int *T; static int *Id; static float *Ce; static Nodo *Nd; static int nn;
static void caja(Nodo *q, int a, int b) {
  for (int k = 0; k < 3; k++) q->lo[k] = 1e9f, q->hi[k] = -1e9f;
  for (int i = a; i < b; i++) for (int j = 0; j < 3; j++) { const float *p = V + 3 * T[3 * Id[i] + j]; for (int k = 0; k < 3; k++) { if (p[k] < q->lo[k]) q->lo[k] = p[k]; if (p[k] > q->hi[k]) q->hi[k] = p[k]; } }
}
static void parte(int id, int a, int b) {
  caja(&Nd[id], a, b); Nd[id].a = a; Nd[id].n = b - a;
  if (b - a <= 4) return;
  float lo[3] = {1e9f, 1e9f, 1e9f}, hi[3] = {-1e9f, -1e9f, -1e9f};
  for (int i = a; i < b; i++) for (int k = 0; k < 3; k++) { float c = Ce[3 * Id[i] + k]; if (c < lo[k]) lo[k] = c; if (c > hi[k]) hi[k] = c; }
  float mejor = 1e30f; int me = -1, mc = 0;
  enum { B = 16 };
  for (int k = 0; k < 3; k++) {
    if (hi[k] - lo[k] < 1e-7f) continue;
    int n[B] = {0}; float bl[B][3], bh[B][3];
    for (int c = 0; c < B; c++) for (int j = 0; j < 3; j++) bl[c][j] = 1e9f, bh[c][j] = -1e9f;
    float e = B / (hi[k] - lo[k]) * .9999f;
    for (int i = a; i < b; i++) { int c = (int)((Ce[3 * Id[i] + k] - lo[k]) * e); n[c]++; for (int j = 0; j < 3; j++) { const float *p = V + 3 * T[3 * Id[i] + j]; for (int m = 0; m < 3; m++) { if (p[m] < bl[c][m]) bl[c][m] = p[m]; if (p[m] > bh[c][m]) bh[c][m] = p[m]; } } }
    float ar[B]; int nr[B]; float l[3] = {1e9f, 1e9f, 1e9f}, h[3] = {-1e9f, -1e9f, -1e9f}; int s = 0;
    for (int c = B - 1; c > 0; c--) { s += n[c]; for (int m = 0; m < 3; m++) { if (bl[c][m] < l[m]) l[m] = bl[c][m]; if (bh[c][m] > h[m]) h[m] = bh[c][m]; } float x = h[0] - l[0], y = h[1] - l[1], z = h[2] - l[2]; ar[c] = s ? x * y + y * z + z * x : 0; nr[c] = s; }
    for (int m = 0; m < 3; m++) l[m] = 1e9f, h[m] = -1e9f;
    s = 0;
    for (int c = 0; c < B - 1; c++) { s += n[c]; for (int m = 0; m < 3; m++) { if (bl[c][m] < l[m]) l[m] = bl[c][m]; if (bh[c][m] > h[m]) h[m] = bh[c][m]; } if (!s || !nr[c + 1]) continue; float x = h[0] - l[0], y = h[1] - l[1], z = h[2] - l[2]; float co = (x * y + y * z + z * x) * s + ar[c + 1] * nr[c + 1]; if (co < mejor) mejor = co, me = k, mc = c; }
  }
  if (me < 0) return;
  float e = B / (hi[me] - lo[me]) * .9999f; int i = a, j = b - 1;
  while (i <= j) { if ((int)((Ce[3 * Id[i] + me] - lo[me]) * e) <= mc) i++; else { int t = Id[i]; Id[i] = Id[j]; Id[j] = t; j--; } }
  if (i == a || i == b) return;
  int h1 = nn; nn += 2; Nd[id].a = h1; Nd[id].n = 0;
  parte(h1, a, i); parte(h1 + 1, i, b);
}
static float rayo(const float *o, const float *d, float tm) {
  float inv[3]; for (int k = 0; k < 3; k++) inv[k] = 1.f / (fabsf(d[k]) < 1e-9f ? 1e-9f : d[k]);
  int pila[64], np = 0; pila[np++] = 0; float best = tm;
  while (np) {
    Nodo *q = &Nd[pila[--np]]; float t0 = 0, t1 = best;
    for (int k = 0; k < 3; k++) { float a = (q->lo[k] - o[k]) * inv[k], b = (q->hi[k] - o[k]) * inv[k]; if (a > b) { float t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; }
    if (t0 > t1) continue;
    if (!q->n) { if (np < 62) { pila[np++] = q->a; pila[np++] = q->a + 1; } continue; }
    for (int i = q->a; i < q->a + q->n; i++) {
      const int *t = T + 3 * Id[i]; const float *A = V + 3 * t[0], *B = V + 3 * t[1], *C = V + 3 * t[2];
      float e1[3], e2[3], p[3], s[3], r[3]; for (int k = 0; k < 3; k++) e1[k] = B[k] - A[k], e2[k] = C[k] - A[k], s[k] = o[k] - A[k];
      p[0] = d[1] * e2[2] - d[2] * e2[1]; p[1] = d[2] * e2[0] - d[0] * e2[2]; p[2] = d[0] * e2[1] - d[1] * e2[0];
      float det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2]; if (fabsf(det) < 1e-14f) continue; det = 1 / det;
      float u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) * det; if (u < 0 || u > 1) continue;
      r[0] = s[1] * e1[2] - s[2] * e1[1]; r[1] = s[2] * e1[0] - s[0] * e1[2]; r[2] = s[0] * e1[1] - s[1] * e1[0];
      float v = (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) * det; if (v < 0 || u + v > 1) continue;
      float w = (e2[0] * r[0] + e2[1] * r[1] + e2[2] * r[2]) * det; if (w > 0 && w < best) best = w;
    }
  }
  return best;
}
// P, N: puntos y normales donde se mide (m). verts, tris: lo que tapa. luz: resultado 0..1
void oclusion(int nv, const float *verts, int nt, const int *tris, int m, const float *P, const float *N, int rayos, float dist, float aparta, float *luz) {
  V = verts; T = tris; Id = malloc(4 * nt); Ce = malloc(12 * (size_t)nt); Nd = malloc(sizeof(Nodo) * (2 * (size_t)nt + 2)); nn = 1;
  for (int i = 0; i < nt; i++) { Id[i] = i; for (int k = 0; k < 3; k++) Ce[3 * i + k] = (V[3 * T[3 * i] + k] + V[3 * T[3 * i + 1] + k] + V[3 * T[3 * i + 2] + k]) / 3; }
  parte(0, 0, nt);
#pragma omp parallel for schedule(dynamic, 512) num_threads(2)
  for (int i = 0; i < m; i++) {
    const float *n = N + 3 * i; float a[3], b[3], o[3];
    if (fabsf(n[2]) < .9f) { a[0] = -n[1]; a[1] = n[0]; a[2] = 0; } else { a[0] = 0; a[1] = -n[2]; a[2] = n[1]; }
    float l = 1 / sqrtf(a[0] * a[0] + a[1] * a[1] + a[2] * a[2] + 1e-12f); for (int k = 0; k < 3; k++) a[k] *= l, o[k] = P[3 * i + k] + n[k] * aparta;
    b[0] = n[1] * a[2] - n[2] * a[1]; b[1] = n[2] * a[0] - n[0] * a[2]; b[2] = n[0] * a[1] - n[1] * a[0];
    unsigned h = (unsigned)i * 2654435761u; float g = (h & 0xffff) / 65536.f, f = ((h >> 16) & 0xffff) / 65536.f, s = 0;
    for (int j = 0; j < rayos; j++) {
      float u = (j + g) / rayos, ph = 6.2831853f * fmodf(j * .61803399f + f, 1.f), r = sqrtf(u), z = sqrtf(1 - u), x = r * cosf(ph), y = r * sinf(ph), d[3];
      for (int k = 0; k < 3; k++) d[k] = a[k] * x + b[k] * y + n[k] * z;
      float t = rayo(o, d, dist) / dist; s += t * t * (3 - 2 * t);
    }
    luz[i] = s / rayos;
  }
  free(Id); free(Ce); free(Nd);
}
