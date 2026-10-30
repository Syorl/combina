/**
 * Adiciona uma quantidade de dias úteis a uma data civil, desconsiderando sábados e domingos.
 */
export function adicionarDiasUteis(dataBase: Date, diasUteis: number): Date {
  const resultado = new Date(dataBase);
  let diasAdicionados = 0;

  while (diasAdicionados < diasUteis) {
    resultado.setDate(resultado.getDate() + 1);
    const diaDaSemana = resultado.getDay();
    // 0 = Domingo, 6 = Sábado
    if (diaDaSemana !== 0 && diaDaSemana !== 6) {
      diasAdicionados++;
    }
  }

  return resultado;
}
