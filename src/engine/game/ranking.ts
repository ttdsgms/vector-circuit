// Ranking dos melhores tempos: ordenação por inserção (crescente por tempo).

export interface EntradaRanking {
  tempo: number; // s
  data?: string;
}

export function ordenarPorInsercao<T extends EntradaRanking>(lista: T[]): T[] {
  const v = [...lista];
  for (let i = 1; i < v.length; i++) {
    const atual = v[i];
    let j = i - 1;
    while (j >= 0 && v[j].tempo > atual.tempo) {
      v[j + 1] = v[j]; // desloca os maiores para a direita
      j--;
    }
    v[j + 1] = atual;
  }
  return v;
}

export function adicionarTempo<T extends EntradaRanking>(ranking: T[], entrada: T, maximo = 5): T[] {
  if (!(entrada.tempo > 0) || !Number.isFinite(entrada.tempo)) throw new Error('Tempo inválido.');
  return ordenarPorInsercao([...ranking, entrada]).slice(0, maximo);
}

// mm:ss.cc
export function formatarTempo(segundos: number): string {
  if (!Number.isFinite(segundos)) return '--:--.--';
  const totalCs = Math.round(segundos * 100);
  const m = Math.floor(totalCs / 6000);
  const s = Math.floor((totalCs % 6000) / 100);
  const cs = totalCs % 100;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}
