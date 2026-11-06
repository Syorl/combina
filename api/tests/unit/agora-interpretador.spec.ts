import { CategoriaAgora, ModoPedidoAgora } from '../../src/modules/agora/agora.constants';
import { InterpretadorAgoraService } from '../../src/modules/agora/service/interpretador-agora.service';

describe('InterpretadorAgoraService (Unitário)', () => {
  let service: InterpretadorAgoraService;

  beforeEach(() => {
    service = new InterpretadorAgoraService();
  });

  describe('Pelo menos 30 casos reais de interpretação em PT-BR', () => {
    const casosReais: Array<{
      frase: string;
      pessoasEsperadas: number | null;
      categoriasEsperadas: CategoriaAgora[];
      horarioEsperado: string | null;
      modoEsperado: ModoPedidoAgora | null;
      descricao: string;
    }> = [
      {
        descricao: '1. Caso clássico da especificação: pizza e cerveja pra 8 em 1 hora',
        frase: 'pizza e cerveja pra 8, aqui em casa, em 1 hora',
        pessoasEsperadas: 8,
        categoriasEsperadas: [CategoriaAgora.COMIDA, CategoriaAgora.BEBIDA],
        horarioEsperado: 'em 1 hora',
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '2. Churrasco com carvão, gelo e chopp hoje à noite',
        frase: 'umas 10 pessoas, churrasco com carne, carvão, gelo e chopp pra entregar hoje à noite',
        pessoasEsperadas: 10,
        categoriasEsperadas: [
          CategoriaAgora.COMIDA,
          CategoriaAgora.GELO_CARVAO,
          CategoriaAgora.BEBIDA,
        ],
        horarioEsperado: 'hoje à noite',
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '3. Reserva de mesa no bar com horário fixo',
        frase: 'quero reservar uma mesa pra 4 amigos no bar às 20h',
        pessoasEsperadas: 4,
        categoriasEsperadas: [CategoriaAgora.RESERVA_BAR],
        horarioEsperado: 'às 20h',
        modoEsperado: ModoPedidoAgora.RESERVA,
      },
      {
        descricao: '4. Hambúrguer e refri para casal com retirada imediata',
        frase: 'hambúrguer e refri pra dois, vou passar aí pra buscar agora',
        pessoasEsperadas: 2,
        categoriasEsperadas: [CategoriaAgora.COMIDA, CategoriaAgora.BEBIDA],
        horarioEsperado: 'agora',
        modoEsperado: ModoPedidoAgora.RETIRADA,
      },
      {
        descricao: '5. Aniversário com bolo e docinhos',
        frase: 'bolo e docinhos pra 15 pessoas, aniversário surpresa, entregar às 19h',
        pessoasEsperadas: 15,
        categoriasEsperadas: [CategoriaAgora.DOCES_BOLO],
        horarioEsperado: 'às 19h',
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '6. Som e luz para festa grande',
        frase: 'caixa de som e iluminação pra festa com 30 pessoas hoje à noite aqui em casa',
        pessoasEsperadas: 30,
        categoriasEsperadas: [CategoriaAgora.SOM_LUZ],
        horarioEsperado: 'hoje à noite',
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '7. Adega rápida: cerveja e gelo pra buscar já',
        frase: 'dois fardos de cerveja e 2 sacos de gelo pra buscar já',
        pessoasEsperadas: null,
        categoriasEsperadas: [CategoriaAgora.BEBIDA, CategoriaAgora.GELO_CARVAO],
        horarioEsperado: 'agora',
        modoEsperado: ModoPedidoAgora.RETIRADA,
      },
      {
        descricao: '8. Pub com horário com minutos',
        frase: 'mesa pra 6 no pub às 21:30',
        pessoasEsperadas: 6,
        categoriasEsperadas: [CategoriaAgora.RESERVA_BAR],
        horarioEsperado: 'às 21:30',
        modoEsperado: ModoPedidoAgora.RESERVA,
      },
      {
        descricao: '9. Pastel e caldo de cana para 3 pessoas agora',
        frase: 'pastel e refrigerante pra 3 aqui em casa agora',
        pessoasEsperadas: 3,
        categoriasEsperadas: [CategoriaAgora.COMIDA, CategoriaAgora.BEBIDA],
        horarioEsperado: 'agora',
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '10. Churrasco de última hora com pessoas por extenso',
        frase: 'churrasco pra vinte pessoas com carne, carvão e cerveja em 2 horas',
        pessoasEsperadas: 20,
        categoriasEsperadas: [
          CategoriaAgora.COMIDA,
          CategoriaAgora.GELO_CARVAO,
          CategoriaAgora.BEBIDA,
        ],
        horarioEsperado: 'em 2 horas',
        modoEsperado: null,
      },
      {
        descricao: '11. Esfihas e refri para turma',
        frase: 'esfihas e coca pra 12 convidados entregar em casa em 45 min',
        pessoasEsperadas: 12,
        categoriasEsperadas: [CategoriaAgora.COMIDA, CategoriaAgora.BEBIDA],
        horarioEsperado: 'em 45 min',
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '12. Pedido individual para viagem',
        frase: 'estou sozinho, lanche e suco pra retirar agora',
        pessoasEsperadas: 1,
        categoriasEsperadas: [CategoriaAgora.COMIDA, CategoriaAgora.BEBIDA],
        horarioEsperado: 'agora',
        modoEsperado: ModoPedidoAgora.RETIRADA,
      },
      {
        descricao: '13. Casal pedindo sushi',
        frase: 'sushi e vinho para casal aqui em casa às 20:00',
        pessoasEsperadas: 2,
        categoriasEsperadas: [CategoriaAgora.COMIDA, CategoriaAgora.BEBIDA],
        horarioEsperado: 'às 20:00',
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '14. Mesa no bistrô',
        frase: 'reserva de mesa para cinco pessoas no bistrô hoje à noite',
        pessoasEsperadas: 5,
        categoriasEsperadas: [CategoriaAgora.RESERVA_BAR],
        horarioEsperado: 'hoje à noite',
        modoEsperado: ModoPedidoAgora.RESERVA,
      },
      {
        descricao: '15. Bebidas e descartáveis para resenha',
        frase: 'cervejas, energéticos e copos descartáveis pra 16 pessoas, entregar urgente',
        pessoasEsperadas: 16,
        categoriasEsperadas: [
          CategoriaAgora.BEBIDA,
          CategoriaAgora.UTILIDADES,
        ],
        horarioEsperado: 'agora',
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '16. Grupo grande no limite (cinquenta pessoas)',
        frase: 'som e luz mais 50 pessoas de comida e bebida aqui em casa às 18h',
        pessoasEsperadas: 50,
        categoriasEsperadas: [
          CategoriaAgora.SOM_LUZ,
          CategoriaAgora.COMIDA,
          CategoriaAgora.BEBIDA,
        ],
        horarioEsperado: 'às 18h',
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '17. Batata frita e burger com retirada no balcão',
        frase: 'hambúrguer e porção de batata frita pra quatro, pego no balcão em 30 minutos',
        pessoasEsperadas: 4,
        categoriasEsperadas: [CategoriaAgora.COMIDA],
        horarioEsperado: 'em 30 minutos',
        modoEsperado: ModoPedidoAgora.RETIRADA,
      },
      {
        descricao: '18. Picanha e espetinhos para almoço',
        frase: 'picanha, espetinhos e carvão pra 7 amigos entregar no almoço',
        pessoasEsperadas: 7,
        categoriasEsperadas: [CategoriaAgora.COMIDA, CategoriaAgora.GELO_CARVAO],
        horarioEsperado: 'no almoço',
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '19. Doces e sobremesas da tarde',
        frase: 'torta doce e brigadeiros pra umas dez pessoas à tarde entregar no meu ap',
        pessoasEsperadas: 10,
        categoriasEsperadas: [CategoriaAgora.DOCES_BOLO],
        horarioEsperado: 'à tarde',
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '20. Bar e boteco com amigos',
        frase: 'mesa no boteco pra oito pessoas tomar chopp às 19:30',
        pessoasEsperadas: 8,
        categoriasEsperadas: [CategoriaAgora.RESERVA_BAR, CategoriaAgora.BEBIDA],
        horarioEsperado: 'às 19:30',
        modoEsperado: ModoPedidoAgora.RESERVA,
      },
      {
        descricao: '21. DJ e iluminação',
        frase: 'dj, som e iluminação para 40 pessoas entregar em casa',
        pessoasEsperadas: 40,
        categoriasEsperadas: [CategoriaAgora.SOM_LUZ],
        horarioEsperado: null,
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '22. Petiscos e cerveja para resenha curta',
        frase: 'petiscos e breja pra 6 cabeças aqui em casa em 1 hora',
        pessoasEsperadas: 6,
        categoriasEsperadas: [CategoriaAgora.COMIDA, CategoriaAgora.BEBIDA],
        horarioEsperado: 'em 1 hora',
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '23. Salgadinhos e bolo com dezenas compostas por extenso',
        frase: 'bolo e salgadinhos pra vinte e cinco pessoas entregar às 17h',
        pessoasEsperadas: 25,
        categoriasEsperadas: [CategoriaAgora.DOCES_BOLO, CategoriaAgora.COMIDA],
        horarioEsperado: 'às 17h',
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '24. Apenas gelo e carvão para retirar',
        frase: 'gelo e carvão pra buscar agora',
        pessoasEsperadas: null,
        categoriasEsperadas: [CategoriaAgora.GELO_CARVAO],
        horarioEsperado: 'agora',
        modoEsperado: ModoPedidoAgora.RETIRADA,
      },
      {
        descricao: '25. Trinta e duas pessoas por extenso',
        frase: 'churrasco com cerveja pra trinta e duas pessoas aqui em casa hoje à noite',
        pessoasEsperadas: 32,
        categoriasEsperadas: [CategoriaAgora.COMIDA, CategoriaAgora.BEBIDA],
        horarioEsperado: 'hoje à noite',
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '26. Meia dúzia de pessoas',
        frase: 'pizza grande pra meia dúzia de pessoas entregar aqui',
        pessoasEsperadas: 6,
        categoriasEsperadas: [CategoriaAgora.COMIDA],
        horarioEsperado: null,
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '27. Vodka, gin e energético pra retirar',
        frase: 'vodka, gin e energético pra 14 amigos vou passar aí pra buscar',
        pessoasEsperadas: 14,
        categoriasEsperadas: [CategoriaAgora.BEBIDA],
        horarioEsperado: null,
        modoEsperado: ModoPedidoAgora.RETIRADA,
      },
      {
        descricao: '28. Quarenta e cinco pessoas com som e comida',
        frase: 'lanches e caixa de som pra quarenta e cinco pessoas em casa em 2 horas',
        pessoasEsperadas: 45,
        categoriasEsperadas: [CategoriaAgora.COMIDA, CategoriaAgora.SOM_LUZ],
        horarioEsperado: 'em 2 horas',
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '29. Uma dúzia de amigos no lounge',
        frase: 'uma dúzia de amigos no lounge pra beber drinks às 22h',
        pessoasEsperadas: 12,
        categoriasEsperadas: [CategoriaAgora.RESERVA_BAR, CategoriaAgora.BEBIDA],
        horarioEsperado: 'às 22h',
        modoEsperado: ModoPedidoAgora.RESERVA,
      },
      {
        descricao: '30. Três pessoas com pizza e cerveja',
        frase: 'pizza e cerveja pra 3 pessoas aqui em casa o mais rápido possível',
        pessoasEsperadas: 3,
        categoriasEsperadas: [CategoriaAgora.COMIDA, CategoriaAgora.BEBIDA],
        horarioEsperado: 'agora',
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
      {
        descricao: '31. Esfiha e refrigerante para retirar',
        frase: 'esfiha de carne e coca pra 5 pessoas retirar no balcão',
        pessoasEsperadas: 5,
        categoriasEsperadas: [CategoriaAgora.COMIDA, CategoriaAgora.BEBIDA],
        horarioEsperado: null,
        modoEsperado: ModoPedidoAgora.RETIRADA,
      },
      {
        descricao: '32. Churrasco completo com acendedor e gelo',
        frase: 'carne, carvão, gelo e refri pra 18 pessoas daqui a 1 hora em casa',
        pessoasEsperadas: 18,
        categoriasEsperadas: [
          CategoriaAgora.COMIDA,
          CategoriaAgora.GELO_CARVAO,
          CategoriaAgora.BEBIDA,
        ],
        horarioEsperado: 'daqui a 1 hora',
        modoEsperado: ModoPedidoAgora.ENTREGA,
      },
    ];

    casosReais.forEach((caso) => {
      it(caso.descricao, () => {
        const resultado = service.interpretar({ texto: caso.frase });

        expect(resultado.textoOriginal).toBe(caso.frase);

        if (caso.pessoasEsperadas !== null) {
          expect(resultado.pessoas).toBe(caso.pessoasEsperadas);
        }

        caso.categoriasEsperadas.forEach((cat) => {
          expect(resultado.categorias).toContain(cat);
        });

        if (caso.horarioEsperado !== null) {
          expect(resultado.horario).toBe(caso.horarioEsperado);
        }

        if (caso.modoEsperado !== null) {
          expect(resultado.modo).toBe(caso.modoEsperado);
        }
      });
    });
  });

  describe('Casos de borda e robustez', () => {
    it('frase sem horário e sem modo retorna campos nulos com categorias identificadas', () => {
      const res = service.interpretar({ texto: 'hambúrguer e batata frita' });
      expect(res.categorias).toContain(CategoriaAgora.COMIDA);
      expect(res.pessoas).toBeNull();
      expect(res.horario).toBeNull();
      expect(res.modo).toBeNull();
    });

    it('não confunde número de horário (ex: em 2 horas) com número de pessoas', () => {
      const res = service.interpretar({ texto: 'pizza para entregar em 2 horas' });
      expect(res.horario).toBe('em 2 horas');
      expect(res.pessoas).toBeNull();
      expect(res.modo).toBe(ModoPedidoAgora.ENTREGA);
    });

    it('identifica pessoas acima de 50 como nulo (limite de 50 da especificação)', () => {
      const res = service.interpretar({ texto: 'festa para 80 pessoas com som' });
      expect(res.pessoas).toBeNull();
      expect(res.categorias).toContain(CategoriaAgora.SOM_LUZ);
    });
  });
});
