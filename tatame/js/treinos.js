// CONTRATO DO MÓDULO: as sessões, os roteiros, as etapas, os jogos e o mapa de posições, passados à mão das tabelas dos livros.
// - Só dados, sem lógica nem DOM. Fonte: Volume 1, cap. 4, 5 e 8; Volume 2, cap. 10; Bem-estar, cap. 6.
// - Passo de treino: {n: nome, d: detalhe, s: séries, reps | seg | sinais, desc: descanso em s, f: ficha, et: etapas, modo}
//   seg = tempo contado; reps = "8 a 12", termina no botão; sinais = N sinais sonoros em hora imprevisível (3 a 15 s)
//   modo: 'resp' (4 s entra, 6 s sai) | 'roteiro' (shadow pelo grafo) | 'troca' (avisa na metade para trocar de lado)
// - tipo da sessão: 'forca' e 'potencia' mudam de séries conforme a semana do bloco (núcleo).

export const ETAPAS = {
  flexao: ['Na parede, pés a um passo largo|3 de 15', 'Mãos numa mesa firme (cerca de 90 cm)|3 de 12', 'Mãos num banco (cerca de 45 cm)|3 de 10', 'No chão|3 de 10', 'Nas argolas, a 30 cm do chão|3 de 8', 'Nas argolas, a 10 cm do chão|3 de 8'],
  suporte: ['Braços estendidos, pés apoiados no banco|3 de 30 s', 'Só as pontas dos pés no banco|3 de 30 s', 'Mergulho curto, com os pés apoiados|3 de 8', 'Descida de 3 a 5 s sem os pés, subida com os pés|3 de 5'],
  remada: ['Corpo quase em pé|3 de 12', 'Corpo inclinado a 45 graus|3 de 12', 'Quase paralelo ao chão, joelhos dobrados|3 de 10', 'Paralelo, pernas estendidas|3 de 10', 'Pernas estendidas, pés num banco|3 de 8'],
  barra: ['Pendurar ativo: ombros puxados para baixo, 20 s|3 de 20 s', 'Com os pés num banco, ajudando a subir|3 de 6', 'Subir com ajuda, descer em 3 a 5 s|3 de 5', 'Barra completa|3 de 5'],
};

/* equipamento: o que se marca em "O que você tem hoje?". Cada passo diz o que usa e pelo que troca; sem troca, sai do treino. */
export const EQUIPAMENTOS = { argolas: 'Argolas', barra: 'Barra', kimono: 'Kimono velho', banco: 'Banco ou degrau', peso: 'Mochila ou galões' };
// O que cada etapa pede, na ordem de ETAPAS. Faltou: vale a etapa mais alta, abaixo dela, que der para fazer.
export const ETAPA_USA = { flexao: ['', 'banco', 'banco', '', 'argolas', 'argolas'], suporte: ['', '', '', ''], remada: ['', '', '', '', 'banco'], barra: ['', 'banco', 'banco', ''] };

// Caminhos do shadow. caminho: os nós na ordem; desvios: para onde ir quando algo falha, saindo do nó `de` (0 = primeiro).
export const ROTEIROS = {
  R1: { nome: 'Montada por baixo até a guarda', caminho: ['Proteção na montada (DP-01)', 'Cotovelo-joelho (FUG-02)', 'Recuperar a guarda (RET-02)', 'Guarda fechada por baixo (POS-02)', 'Quebrar a postura (GRD-01)'], desvios: [{ de: 1, quando: 'O cotovelo-joelho não saiu', passos: ['Upa (FUG-01)', 'Guarda por cima (POS-01)'] }] },
  R2: { nome: 'Cem quilos por baixo', caminho: ['Enquadramento', 'Fuga de quadril (MOV-01)', 'Cem quilos para a guarda (FUG-03)', 'Guarda fechada (POS-02)'], desvios: [{ de: 2, quando: 'A guarda não voltou', passos: ['Cem quilos para os joelhos (FUG-04)', 'Levantar técnico (MOV-03)'] }] },
  R3: { nome: 'O caminho de cima', caminho: ['Abrir a guarda em pé (PAS-04)', 'Toreando (PAS-02)', 'Cem quilos (POS-04)', 'Joelho na barriga (TRA-02)', 'Montada (TRA-05)', 'Costas (TRA-03)', 'Mata-leão (FIN-07)'], desvios: [{ de: 2, quando: 'Ele vira tartaruga', passos: ['Ataque à tartaruga (POS-09)', 'Tartaruga para as costas (TRA-04)'] }] },
  R4: { nome: 'Cadeia da guarda fechada', caminho: ['Quebrar a postura (GRD-01)', 'Ângulo e controle de braço (GRD-02)', 'Chave de braço (FIN-03)', 'Ele empilha: triângulo (FIN-05)'], desvios: [{ de: 0, quando: 'Ele levanta', passos: ['Pêndulo (RSP-03)'] }, { de: 0, quando: 'Ele apoia a mão', passos: ['Kimura (FIN-02)'] }] },
  R5: { nome: 'Defesa de queda em cadeia', caminho: ['Distância e postura (DQD-01)', 'Freio no ombro e na cabeça (DQD-02)', 'Sprawl (DQD-03)', 'Frente da cabeça (DQD-04)', 'Costas (TRA-04)'], desvios: [{ de: 2, quando: 'A queda entrou', passos: ['Quebra-queda (MOV-06)', 'Cair na guarda (DQD-05)'] }] },
  R6: { nome: 'Costas e tartaruga por baixo', caminho: ['Costas tomadas: proteger o pescoço', 'Ombros no chão (FUG-05)', 'Guarda (POS-02)', 'Tartaruga para a guarda (FUG-07)'], desvios: [{ de: 2, quando: 'Ele chega ao joelho na barriga', passos: ['Fuga do joelho na barriga (FUG-06)', 'Guarda (POS-02)'] }] },
};

export const RESTRICOES = [
  { nome: 'Um lado só', d: 'A rodada inteira para o seu lado mais fraco.' },
  { nome: 'Sinal sorteado', d: 'A cada sinal, imagine que falhou e siga um desvio do caminho.', aleatorio: true },
  { nome: 'Ritmo de luta', d: 'A cada minuto, 20 s fortes e 40 s de controle.', ritmo: true },
];

const AQUECER = [
  { n: 'Fuga de quadril', reps: '10', f: 'MOV-01' }, { n: 'Ponte', reps: '10, alternando os lados', f: 'MOV-02' },
  { n: 'Levantar técnico', reps: '3 para cada lado', f: 'MOV-03' }, { n: 'Círculos de ombro', reps: '10 para frente, 10 para trás' }, { n: 'Agachamento lento', reps: '10' },
];
const aquecer = (voltas) => Array.from({ length: voltas }, (_, i) => AQUECER.map((p) => ({ ...p, grupo: `Aquecimento, volta ${i + 1} de ${voltas}` }))).flat();

const PEGADA = [
  { n: 'Pendurar no kimono', d: 'As duas lapelas por cima da barra, uma em cada mão. Na primeira semana, pés apoiados.', seg: 20, s: 4, desc: 90, usa: ['barra', 'kimono'] },
  { n: 'Pegada de gola parada', d: 'Kimono na barra, corpo inclinado para trás. Troque de mão no sinal.', seg: 40, s: 3, desc: 60, modo: 'troca', usa: ['barra', 'kimono'] },
  { n: 'Pinça na manga', d: 'Segure a manga entre o polegar e os dedos, com a mochila na outra ponta. Troque de mão no sinal.', seg: 40, s: 3, desc: 60, modo: 'troca', usa: ['kimono', 'peso'] },
  { n: 'Caminhada com peso', d: 'Dois galões de água ou duas sacolas pesadas.', reps: '30 metros', s: 3, desc: 60, usa: ['peso'] },
];
const DEZ = [
  ['Respiração de recuperação', 'Deitado de costas. Entra em 4 s, sai em 6.', 'RES-01', 'resp'], ['Quadril em 90/90', 'Sentado, uma perna à frente e outra ao lado, dobradas.', 'MOB-03', 'troca'],
  ['Borboleta sentado', 'Plantas dos pés juntas, joelhos para os lados.'], ['Afundo ajoelhado', 'Alongue a frente do quadril de trás.', 'MOB-07', 'troca'],
  ['Livro aberto', 'De lado, joelhos dobrados; abra o braço de cima para o lado oposto.', 'MOB-02', 'troca'], ['Gato e vaca', 'De quatro apoios.', 'MOB-01'],
  ['Glúteo cruzado', 'De costas, tornozelo sobre o joelho oposto; puxe a coxa.', '', 'troca'], ['Ombros com a faixa', 'Mãos afastadas na faixa ou numa toalha, braços por cima da cabeça, sem forçar.', 'MOB-05'],
  ['Pescoço', 'Inclinações suaves para os lados e para frente, sem rodar com força.'], ['Pernas no ar', 'Pedale devagar e faça círculos com os pés, como na guarda.', 'MOB-04'],
].map(([n, d, f, modo]) => ({ n, d, f, modo, seg: 60 }));
const RESPIRAR = { n: 'Respiração lenta', d: 'Deitado de costas. Entra em 4 s, sai em 6.', seg: 180, modo: 'resp', f: 'RES-01' };
/** O fim de todo treino que ainda não termina respirando. Sem descanso antes: ele já espera o toque. */
export const fechoDe = (id, minutos) => [
  ...(id === 'rola' ? [{ n: 'Andar devagar', d: 'Ande até o fôlego baixar.', seg: 60, fecho: true }] : []),
  { ...RESPIRAR, d: 'Deite de costas quando o fôlego baixar. Entra em 4 s, sai em 6.', seg: minutos <= 15 ? 60 : 180, fecho: true },
];
const SHADOW = { n: 'Sombra pelo caminho', modo: 'roteiro', seg: 300, s: 3, desc: 60 };
const URSO = { n: 'Urso', d: 'Joelhos a um palmo do chão.', seg: 30, s: 3, desc: 60, f: 'ANI-02' };
const PONTE_EXPLOSIVA = { n: 'Ponte explosiva e fuga de quadril', reps: '6 por lado', s: 3, desc: 90, f: 'MOV-02' };
const RASTEJAR = { n: 'Rastejar baixo', d: 'De bruços, puxe o corpo com os cotovelos, quadril colado ao chão.', seg: 40, s: 3, desc: 60, puxar: true };
const CANOA = { n: 'Canoa', d: 'Lombar no chão, joelhos dobrados.', seg: 25, s: 3, desc: 60 };

export const SESSOES = {
  forcaA: { nome: 'Força A', curto: 'Força', tipo: 'forca', min: '45 a 60', sub: 'Empurrar, pernas e pegada', subAdaptada: 'Empurrar e pernas, com o que você tem', passos: [...aquecer(2),
    { n: 'Flexão de braço', reps: '6 a 10', s: 3, desc: 90, et: 'flexao' }, { n: 'Agachamento com pausa', d: '2 s parado embaixo.', reps: '8 a 12', s: 3, desc: 90 },
    { n: 'Suporte nas argolas', reps: '15 a 30 s', s: 3, desc: 60, et: 'suporte', usa: ['argolas', 'banco'], troca: URSO }, { n: 'Afundo para trás', d: 'Alternando as pernas.', reps: '6 a 8 por perna', s: 3, desc: 60 },
    { n: 'Ponte com uma perna', reps: '8 a 12 por perna', s: 3, desc: 60 }, { n: 'Salto no caixote baixo', d: '30 cm. Desça andando. Pare se a aterrissagem ficar barulhenta ou os joelhos entrarem.', reps: '3', s: 3, desc: 90, usa: ['banco'], troca: PONTE_EXPLOSIVA }, ...PEGADA] },
  forcaB: { nome: 'Força B', curto: 'Força', tipo: 'forca', min: '45 a 60', sub: 'Puxar e tronco', subAdaptada: 'Tronco e solo, com o que você tem', passos: [...aquecer(2),
    { n: 'Remada nas argolas', reps: '8 a 12', s: 3, desc: 90, et: 'remada', usa: ['argolas'], troca: RASTEJAR }, { n: 'Barra', reps: '3 a 5', s: 3, desc: 120, et: 'barra', usa: ['barra'], troca: { ...SHADOW, seg: 180, s: 2, puxar: true } },
    CANOA, { n: 'Prancha lateral', d: 'Troque de lado no sinal.', seg: 50, s: 3, desc: 60, modo: 'troca' },
    { n: 'Deslizamento nas argolas', d: 'De joelhos, argolas baixas, amplitude curta. Não arqueie a lombar.', reps: '6 a 8', s: 3, desc: 90, usa: ['argolas'], troca: { ...CANOA, s: 1 } }, { n: 'Remada com pegada de gola', d: 'Kimono na barra, corpo inclinado para trás.', reps: '8 por lado', s: 3, desc: 60, usa: ['barra', 'kimono'] },
    { n: 'Pescoço com a própria mão', d: '10 s em cada direção, força leve. Aumente a duração, nunca a força.', seg: 40, s: 1 }] },
  potencia: { nome: 'Potência e sombra', curto: 'Potência', tipo: 'potencia', min: '45', sub: 'Reagir ao sinal, com velocidade e técnica', precisa: 'Espaço livre no chão', passos: [...aquecer(1),
    { n: 'Sprawl ao sinal', d: 'Quadril no chão, pernas afastadas. Volte à base de luta.', sinais: 6, s: 4, desc: 90, f: 'MOV-07' }, { n: 'Levantar técnico ao sinal', d: 'Alterne os lados. Termine em base, sem olhar para baixo.', sinais: 6, s: 4, desc: 90, f: 'MOV-03' },
    { n: 'Entrada de baiana', d: 'Contra um colchão dobrado ou no ar. O quadril abaixa antes da cabeça.', reps: '5', s: 4, desc: 90, f: 'QDA-02' }, PONTE_EXPLOSIVA, SHADOW] },
  jogos: { nome: 'Jogos com parceiro', curto: 'Jogos', tipo: 'jogos', min: '45', sub: 'Resolver um problema de verdade, contra resistência', precisa: 'Um parceiro', passos: aquecer(1) },
  shadow: { nome: 'Sombra de resistência', curto: 'Sombra', tipo: 'shadow', min: '45', sub: 'Sozinho, percorrendo um caminho do mapa', precisa: 'Espaço livre no chão', passos: [...aquecer(1), { ...SHADOW, s: 6 }] },
  meujogo: { nome: 'Meu jogo', curto: 'Meu jogo', tipo: 'shadow', min: '20', sub: 'O caminho que você escolheu', precisa: 'Espaço livre no chão', passos: [SHADOW] }, // só pelo Mapa; é extra, não conta como o treino do dia
  mobilidade10: { nome: 'Mobilidade', curto: 'Mobilidade', min: '11', sub: 'Dez posições de um minuto, para depois do tatame', passos: DEZ },
  mobilidade40: { nome: 'Mobilidade longa', curto: 'Mobilidade', min: '40', sub: 'Para a guarda chegar onde precisa', precisa: 'Uma parede', passos: [...aquecer(1), ...DEZ.map((p) => ({ ...p, grupo: 'Volta 1 de 2' })), ...DEZ.map((p) => ({ ...p, grupo: 'Volta 2 de 2, um pouco mais de amplitude' })),
    { n: 'Giro de quadril de costas', d: 'Com os pés numa parede.', reps: '10 por lado', s: 3, desc: 30, f: 'MOV-08' }, { n: 'Pés no quadril dele', d: 'Parceiro imaginário andando em volta. Pedale a guarda.', seg: 120 },
    { n: 'Agachamento profundo com apoio', seg: 30, s: 3, desc: 20, f: 'MOB-06' }, { n: 'Círculos de punho', d: 'De quatro apoios.', seg: 60 }] },
  locomocao: { nome: 'Movimento no solo', curto: 'Solo', min: '30', sub: 'Urso, caranguejo e respiração', nota: 'Acima de 90 kg: comece com as mãos num banco ou com os punhos fechados.', passos: [{ n: 'Articulações', d: 'Punhos, ombros, quadril e tornozelos.', seg: 180 }, { n: 'Camarão em deslocamento', seg: 60, f: 'MOV-01' },
    ...[1, 2, 3].flatMap((v) => [['Urso', 'Joelhos a um palmo do chão.', 'ANI-02'], ['Caranguejo', 'Barriga para cima, quadril alto.', 'ANI-03'], ['Camarão', 'Fuga de quadril seguida.', 'MOV-01'], ['Troca de pernas sentado', 'Sem as mãos, se der.', 'MOB-03']].map(([n, d, f]) => ({ n, d, f, seg: 30, desc: 30, descFim: true, grupo: `Volta ${v} de 3` }))),
    { n: 'Rastejar baixo', d: 'De bruços, cotovelos e joelhos, quadril colado ao chão.', seg: 60 }, { n: 'Escorpião', d: 'De bruços, leve um pé ao chão do lado oposto.', seg: 60, modo: 'troca' }, { n: 'Troca de pernas sentado', seg: 60, f: 'MOB-03' },
    { n: 'Respiração com peso', d: 'Um peso leve sobre a barriga. Tire na hora em que incomodar.', seg: 120, modo: 'resp', f: 'RES-02', usa: ['peso'], troca: { ...RESPIRAR, seg: 120 } }, RESPIRAR] },
  wrestling: { nome: 'Sombra em pé', curto: 'Em pé', min: '15', sub: 'Base, troca de nível, passo e sprawl', passos: [...aquecer(1), ...['Só defesa', 'Só entradas', 'Entrada seguida de sprawl', 'Livre'].map((d) => ({ n: 'Sombra em pé', d: `${d}.`, fs: ['MOV-09', 'MOV-10', 'MOV-07', 'MOV-03'], seg: 120, desc: 60, descFim: true }))] },
  recuperacao: { nome: 'Recuperação leve', curto: 'Leve', min: '30', sub: 'Sair melhor do que entrou', passos: [{ n: 'Caminhada', d: 'Num ritmo em que dá para conversar.', seg: 1200, f: 'RES-04' }, ...[1, 2, 4, 6].map((i) => DEZ[i]), { ...RESPIRAR, seg: 300 }] },
  curto: { nome: 'Treino de 15 minutos', curto: '15 min', tipo: 'shadow', min: '15', sub: 'Para o dia corrido: mantém o hábito', passos: [{ n: 'Fuga de quadril', reps: '10', f: 'MOV-01' }, { n: 'Ponte', reps: '10', f: 'MOV-02' }, { n: 'Levantar técnico', reps: '3 por lado', f: 'MOV-03' },
    ...[1, 2, 3, 4].flatMap((r) => [{ ...SHADOW, s: 1, desc: 0, seg: 60, grupo: `Rodada ${r} de 4`, livre: true }, r % 2 ? { n: 'Flexão de braço', d: 'Quantas saírem limpas.', seg: 60, et: 'flexao', grupo: `Rodada ${r} de 4` } : { n: 'Remada nas argolas', d: 'Quantas saírem limpas.', seg: 60, et: 'remada', grupo: `Rodada ${r} de 4`, usa: ['argolas'], troca: { ...RASTEJAR, seg: 60, s: 1, desc: 0, grupo: `Rodada ${r} de 4` } }]),
    { n: 'Pendurar no kimono', d: 'Ou pegada de gola.', seg: 30, s: 3, desc: 30, usa: ['barra', 'kimono'] }] },
  rola: { nome: 'Cronômetro de rola', curto: 'Rola', min: '33', sub: '5 rodadas de 5 minutos, 1 de descanso', passos: [{ n: 'Rola', d: 'Os dois conseguem conversar? Então está leve.', seg: 300, s: 5, desc: 60 }] },
  leveA: { nome: 'Chão e respiração', curto: 'Leve', min: '25', sub: 'Descer, subir e cair, sem pressa', leve: true, precisa: 'Uma cadeira firme e um tapete', passos: [RESPIRAR, { n: 'Gato e vaca', seg: 90, f: 'MOB-01' }, { n: 'Balanço de costas', seg: 90, f: 'CHA-04' }, { n: 'Sentar e levantar com apoio', d: 'Depois de 4 semanas, apoiando um joelho.', seg: 480, f: 'CHA-01' }, { n: 'Quebra-queda de lado', seg: 150, f: 'CHA-05' }, { n: 'Quebra-queda para trás', seg: 150, f: 'CHA-06' }, { n: 'Levantar depois de uma queda', seg: 180, f: 'CHA-07' }, { n: 'Respiração com peso leve', seg: 180, modo: 'resp', f: 'RES-02', usa: ['peso'], troca: RESPIRAR }] },
  leveB: { nome: 'Bichos', curto: 'Leve', min: '25', sub: 'Gato, urso e caranguejo no seu nível', leve: true, precisa: 'Um tapete', passos: [{ n: 'Suspiro duplo', d: 'Duas puxadas curtas pelo nariz, uma saída longa pela boca.', seg: 180, f: 'RES-03' }, { n: 'Gato e vaca', seg: 90, f: 'MOB-01' }, { n: 'Ombros com a toalha', seg: 90, f: 'MOB-05' },
    ...[1, 2, 3].flatMap((v) => [['Gato', 'ANI-01'], ['Urso', 'ANI-02'], ['Caranguejo', 'ANI-03']].map(([n, f]) => ({ n, f, seg: 30, desc: 45, descFim: true, grupo: `Volta ${v} de 3` }))), { n: 'Troca de pernas sentado', seg: 180, f: 'MOB-03' }, { ...RESPIRAR, seg: 300 }] },
  leveC: { nome: 'Mobilidade e caminhada', curto: 'Leve', min: '30', sub: 'Quadril, ombro e coluna; depois andar', leve: true, passos: [{ n: 'Um minuto de calma', d: 'Em pé.', seg: 120, f: 'RES-05' }, ...[['Livro aberto', 'MOB-02'], ['Joelho ao peito', 'MOB-04'], ['Cócoras com apoio', 'MOB-06'], ['Abrir a frente do quadril', 'MOB-07']].map(([n, f]) => ({ n, f, seg: 180, modo: 'troca' })), { n: 'Troca de pernas sentado', seg: 120, f: 'MOB-03' }, { n: 'Gato e vaca', seg: 120, f: 'MOB-01' }, { n: 'Caminhada', d: 'Respirando pelo nariz.', seg: 600, f: 'RES-04' }] },
};

// Jogos dos Volumes 1 e 2. Os do Catálogo (JOG-38 a 62) vêm de dentro dos estudos.
const J = (nome, seg, comeca, voce, ele, regra = '') => ({ nome, seg, comeca, voce, ele, regra });
export const JOGOS = {
  'JOG-01': J('Sobreviver nos cem quilos', 60, 'Cem quilos estabilizados', 'Baixo: volta à guarda ou aos joelhos', 'Cima: monta ou finaliza', 'Sem finalização para quem está por baixo'),
  'JOG-02': J('Passar ou raspar', 60, 'Guarda aberta, passador em pé', 'Guardeiro: raspa', 'Passador: estabiliza nos cem quilos ou no joelho na barriga por 3 s', 'Sem finalizações'),
  'JOG-03': J('Só pegadas', 120, 'De joelhos ou em pé', 'Quem mantiver duas pegadas boas por 5 s', 'O mesmo', 'Não vale derrubar nem puxar para a guarda'),
  'JOG-04': J('Montada sem finalizar', 60, 'Montada', 'Baixo: sai da montada', 'Cima: mantém os 60 s ou pega as costas', 'Ninguém finaliza'),
  'JOG-05': J('Defesa de queda', 60, 'Em pé, base de luta', 'Defensor: chega na frente da cabeça', 'Atacante: derruba e estabiliza', 'Um só ataca de baiana, o outro só defende; 5 ataques por rodada'),
  'JOG-06': J('Retenção sob pressão', 60, 'Guarda aberta, passador de joelhos, com pegadas no quadril', 'Guardeiro: recompõe com os pés no quadril por 5 s, ou meia guarda de lado', 'Passador: cem quilos por 3 s', 'Passador só com pressão; guardeiro não raspa nem finaliza'),
  'JOG-07': J('Costas e fuga das costas', 60, 'Costas com ganchos e cinto de segurança', 'Defensor: ombros no chão e chega à guarda ou à meia', 'Atacante: finaliza ou mantém os 60 s', 'Só mata-leão, devagar'),
  'JOG-08': J('Tartaruga', 60, 'Tartaruga, atacante ao lado', 'Defensor: volta à guarda ou fica em pé', 'Atacante: dois ganchos ou cem quilos', 'Sem finalizações'),
  'JOG-09': J('Guarda fechada: postura e raspagem', 90, 'Guarda fechada', 'Baixo: raspa', 'Cima: abre a guarda e fica com a postura por 3 s', 'Baixo só quebra a postura e raspa; cima só recupera a postura e abre'),
  'JOG-10': J('Luta em pé só com defesa', 90, 'Em pé, base de luta', 'Defensor: chega na frente da cabeça ou termina em pé', 'Atacante: derruba e estabiliza', 'Atacante usa baiana ou osoto gari; o defensor não ataca'),
  'JOG-11': J('Raspar ou passar na guarda aberta', 180, 'Guarda aberta escolhida, com duas pegadas', 'Guardeiro: raspagem ou costas', 'Passador: passagem estabilizada por 3 s', 'Reinicia a cada ponto'),
  'JOG-12': J('Meia guarda com esgrima', 120, 'Meia guarda, o de baixo de lado e com esgrima', 'Baixo: raspagem ou costas', 'Cima: tira a esgrima, achata e chega aos cem quilos'),
  'JOG-13': J('Pressão contra retenção', 120, 'Passador colado, guardeiro no escudo de joelho', 'Guardeiro: recoloca as duas pernas na frente ou raspa', 'Passador: peito colado e cem quilos por 3 s'),
  'JOG-14': J('Cadeia da guarda', 120, 'Guarda fechada, postura de cima quebrada', 'Baixo: chave de braço, triângulo ou omoplata, ou raspar a partir deles', 'Cima: recupera a postura e abre a guarda'),
  'JOG-15': J('Costas com troca de lado', 60, 'Costas com cinto de segurança e ganchos', 'De trás: finaliza ou mantém as costas por 1 min', 'De baixo: ombros no chão e vira de frente'),
  'JOG-16': J('Pegada e queda', 120, 'Em pé, sem pegadas', 'Quem derrubar e ficar por cima por 3 s', 'O mesmo, ou puxar com pegada e raspar em até 30 s', 'Puxar sem pegada perde o ponto'),
  'JOG-17': J('Dilema obrigatório', 120, 'Guarda fechada, postura quebrada', 'Baixo: só pontua com a segunda ameaça, até 2 s depois da primeira', 'Cima: recupera a postura e abre a guarda'),
  'JOG-18': J('Pegada e desequilíbrio', 120, 'Em pé', 'Quem obrigar o outro a dar um passo para não cair', 'O mesmo, ou derrubar com controle', 'Queda completa só com quem domina o quebra-queda'),
  'JOG-19': J('Calcanhar escondido', 60, 'Uma perna presa no ashi garami reto', 'Defensor: limpa a linha do joelho e chega a uma posição neutra', 'Atacante: fecha a pegada no calcanhar e para', 'Nenhuma rotação: na pegada, a jogada termina'),
  'JOG-20': J('Luta com plano', 360, 'Um recebe um papel com o jogo; o outro planeja em 2 min', 'Lute o seu plano', 'Lute o papel que recebeu', 'Depois, comparem: em que fase o plano falhou primeiro?'),
  'JOG-21': J('Só punho', 60, 'Em pé, frente a frente', 'Prender um punho por 3 s', 'Soltar e prender o punho do outro'),
  'JOG-22': J('Duas por dentro', 60, 'Clinche', 'As duas esgrimas ou a cinturada', 'Recuperar uma esgrima'),
  'JOG-23': J('Sprawl e volta', 60, 'Um em base, outro entra na perna', 'Chegar ao quadril', 'Sprawl e chegar à gravata frontal'),
  'JOG-24': J('Frente da cabeça', 60, 'Gravata frontal', 'Chegar às costas', 'Ficar de pé ou sentar na guarda'),
  'JOG-25': J('Subir ou passar', 60, 'Guarda sentada', 'Passar com cinturada', 'Subir para a queda de uma perna ou manter a guarda'),
  'JOG-26': J('X de uma perna', 60, 'X de uma perna', 'Raspar e ficar de pé', 'Passar ou sair da perna'),
  'JOG-27': J('Linha do joelho', 60, 'Ashi garami reto, sem chave', 'Manter o controle por 20 s', 'Limpar o joelho'),
  'JOG-28': J('A chave falhou', 60, 'Ashi garami reto, quem defende já sentado', 'Chegar por cima', 'Chegar por cima'),
  'JOG-29': J('Troca de pernas', 60, '50/50', 'Chave permitida, lenta', 'Sair por cima', 'Combinem antes o que vale nas pernas, conforme a faixa dos dois'),
};

// Mapa: [chave, nome, lado, prioridade na dívida (menor = sobreviver primeiro), roteiro, jogo, estudos, fichas em ordem de estudo]
const P = (chave, nome, lado, ordem, roteiro, jogo, estudos, fichas) => ({ chave, nome, lado, ordem, roteiro, jogo, estudos: estudos.split(' ').filter(Boolean).map((n) => `CAM-${n}`), fichas: fichas.split(' ') });
export const POSICOES = [
  P('pe-defesa', 'Em pé', 'defesa', 8, 'R5', 'JOG-05', '', 'DQD-01 DQD-02 DQD-03 DQD-04 DQD-05 PEG-02 DQD-08 DQD-09 DQD-06 DQD-07 DQD-10'),
  P('pe-ataque', 'Em pé', 'ataque', 17, 'R5', 'JOG-16', '24 25 22', 'PEG-01 QDA-01 QDA-02 QDA-03 PEG-03 AMA-01 AMA-02 AMA-03 AMA-04 AMA-05 AMA-06 QDA-08 QDA-09 QDA-10 PEG-05 QDA-04 QDA-05 QDA-06 QDA-07 AMA-07 QDA-11 QDA-12'),
  P('fechada-baixo', 'Guarda fechada', 'baixo', 9, 'R4', 'JOG-09', '01 02 03 04', 'POS-02 GRD-01 GRD-02 FIN-02 FIN-03 FIN-05 FIN-06 RSP-01 RSP-02 RSP-03 GRD-03 FIN-08 FIN-09'),
  P('fechada-cima', 'Guarda fechada', 'cima', 10, 'R3', 'JOG-09', '14', 'POS-01 PAS-01 PAS-04 PAS-03'),
  P('aberta-baixo', 'Guarda aberta', 'baixo', 7, 'R2', 'JOG-06', '13 08 09 11 12', 'RET-01 RET-02 POS-18 RSP-09 PEG-04 POS-11 GRD-04 RSP-04 TRA-07 POS-12 RSP-08 POS-13 RSP-05 POS-14 RSP-06 RET-06 POS-19 POS-20 RSP-10 TRA-12'),
  P('aberta-cima', 'Guarda aberta', 'cima', 11, 'R3', 'JOG-02', '15 16', 'PAS-02 PAS-11 PAS-09 PAS-10 PAS-12'),
  P('meia-baixo', 'Meia guarda', 'baixo', 6, 'R2', 'JOG-12', '06 05 07', 'RET-03 RET-05 RET-04 POS-15 RSP-07 TRA-08'),
  P('meia-cima', 'Meia guarda', 'cima', 12, 'R3', 'JOG-13', '15', 'POS-03 PAS-05 PAS-08 PAS-06 PAS-07'),
  P('cem-baixo', 'Cem quilos', 'baixo', 4, 'R2', 'JOG-01', '06', 'FUG-03 FUG-04 MOV-01'),
  P('cem-cima', 'Cem quilos', 'cima', 13, 'R3', 'JOG-01', '17 19', 'POS-04 TRA-01 TRA-02 FIN-01 POS-05 POS-10 TRA-06 FIN-13'),
  P('joelho-baixo', 'Joelho na barriga', 'baixo', 3, 'R6', 'JOG-54', '', 'FUG-06'),
  P('joelho-cima', 'Joelho na barriga', 'cima', 14, 'R3', 'JOG-54', '17', 'POS-06 TRA-05'),
  P('montada-baixo', 'Montada', 'baixo', 2, 'R1', 'JOG-04', '', 'FUG-02 FUG-01 DP-01'),
  P('montada-cima', 'Montada', 'cima', 15, 'R3', 'JOG-04', '18 17', 'POS-07 FIN-04 TRA-03 TRA-10 FIN-10'),
  P('costas-baixo', 'Costas', 'baixo', 1, 'R6', 'JOG-07', '', 'FUG-05 FUG-10'),
  P('costas-cima', 'Costas', 'cima', 16, 'R3', 'JOG-07', '21', 'POS-08 FIN-07 POS-22 POS-16 TRA-09 FIN-11'),
  P('tartaruga-baixo', 'Tartaruga', 'baixo', 5, 'R6', 'JOG-08', '', 'FUG-07 FUG-08'),
  P('tartaruga-cima', 'Tartaruga', 'cima', 18, 'R3', 'JOG-08', '20 22 23', 'POS-09 TRA-04 POS-17 TRA-11 POS-21 FIN-17 FIN-18 FIN-19'),
  P('pernas-defesa', 'Pernas', 'defesa', 5.5, '', 'JOG-19', '', 'PER-01 PER-02 PER-09 FUG-09'),
  P('pernas-ataque', 'Pernas', 'ataque', 19, '', 'JOG-27', '10', 'PER-03 PER-04 PER-05 PER-06 FIN-12 FIN-20 RSP-11 PER-07 PER-08 FIN-14 FIN-15 FIN-16 PER-10 PER-11 FIN-21 FIN-22'),
];
export const OUTRAS = [
  { chave: 'base', nome: 'Movimentos de base', d: 'Treinam-se sozinho e estão dentro de quase tudo', tipos: ['MOV'] },
  { chave: 'defesa-pessoal', nome: 'Defesa pessoal', d: 'Sair, controlar, ir embora', tipos: ['DP'] },
  { chave: 'corpo', nome: 'Corpo e respiração', d: 'Leve, para qualquer pessoa', tipos: ['RES', 'CHA', 'ANI', 'MOB'] },
];

// O que fazer primeiro em cada posição ruim (Volume 1, 1.3).
export const PRIORIDADE = {
  'costas-baixo': 'Proteja o pescoço e leve os ombros ao chão.', 'montada-baixo': 'Cotovelos colados. Não empurre com o braço esticado.',
  'joelho-baixo': 'Empurre o joelho e fuja com o quadril.', 'cem-baixo': 'Enquadre, fuja com o quadril, recupere a guarda ou fique de joelhos.',
  'tartaruga-baixo': 'Cotovelos nos joelhos, não deixe entrar ganchos.', 'meia-baixo': 'De lado, com enquadramento. Nunca achatado de costas.',
  'aberta-baixo': 'Pés sempre no corpo dele: bíceps, quadril, coxa.', 'fechada-baixo': 'Quem controla a postura controla o jogo.',
  'pernas-defesa': 'Limpe o joelho antes de girar. Com o calcanhar preso, bata.',
};

// Meu jogo: casa → ataque → "e se ele defender?" → volta. As reações vêm das fichas (Reação/Cadeias de cada ataque); os testes cobram que o plano B esteja escrito lá.
// A(início, planos, fim): início = o que vem antes do ataque; fim = onde se chega se der certo (finalização não tem).
const A = (inicio, planos, fim = '') => ({ inicio: inicio.split(' '), planos, fim });
export const JOGO = {
  baixo: {
    casas: {
      'fechada-baixo': { nome: 'Guarda fechada', ataques: {
        'FIN-05': A('POS-02 GRD-01 GRD-02', [['Ele estica o braço preso', 'FIN-03'], ['Ele levanta a postura', 'RSP-02'], ['Ele levanta a postura', 'FIN-09']]),
        'FIN-03': A('POS-02 GRD-01 GRD-02', [['Ele empilha e defende o braço', 'FIN-05'], ['Ele se levanta', 'RSP-03'], ['Ele apoia a mão no chão', 'FIN-02'], ['Ele empilha e defende o braço', 'FIN-09']]),
        'FIN-02': A('POS-02 GRD-01 GRD-02', [['Ele segura a própria faixa', 'RSP-02'], ['Ele puxa o braço e se levanta', 'FIN-08']]),
        'FIN-06': A('POS-02 GRD-01', [['Ele empurra os seus cotovelos', 'FIN-03'], ['Ele se levanta', 'RSP-01'], ['Ele se levanta', 'RSP-02']]),
        'RSP-01': A('POS-02', [['Ele apoia o joelho longe', 'FIN-03'], ['Ele apoia o joelho longe', 'FIN-05'], ['Ele recua e fica ereto', 'RSP-02']], 'POS-07'),
        'RSP-02': A('POS-02', [['Ele apoia a mão no chão', 'FIN-02'], ['Ele se curva sobre você', 'GRD-01']], 'POS-07'),
        'RSP-03': A('POS-02', [['Ele apoia a mão no chão', 'FIN-02'], ['Ele pesa para o outro lado', 'FIN-03'], ['Ele pesa para o outro lado', 'FIN-05']], 'POS-07'),
        'FIN-08': A('POS-02 GRD-01', [['Ele tira a cabeça', 'DQD-04'], ['Ele passa para o lado', 'FIN-02']]),
        'FIN-09': A('POS-02 GRD-01 GRD-02', [['Ele senta e se afasta', 'FIN-05'], ['Ele estica o braço', 'FIN-03']]),
      } },
      'aberta-baixo': { nome: 'Guarda aberta', ataques: {
        'RSP-09': A('POS-18', [['Ele abraça o seu braço por cima ou busca a guilhotina', 'POS-18'], ['Ele joga as pernas para trás', 'POS-20']]),
        'RSP-04': A('POS-11', [['Ele abre a perna e se apoia', 'TRA-07']], 'POS-07'),
        'TRA-07': A('POS-11', [['Ele puxa o braço de volta', 'RSP-04'], ['Ele fica de quatro', 'POS-09']], 'POS-08'),
        'RSP-08': A('POS-12', [['Ele dá um passo largo', 'RSP-06'], ['Ele empilha', 'FIN-05'], ['Ele empilha', 'FIN-09']]),
        'RSP-05': A('POS-13', [['Ele se levanta', 'RSP-08'], ['Ele empilha', 'FIN-09']]),
        'RSP-06': A('POS-14', [['Ele avança o quadril', 'POS-12'], ['Ele avança e se ajoelha', 'POS-11']], 'PAS-02'),
        'RSP-10': A('POS-20', [['Ele deixa a perna presa', 'PER-03']], 'PAS-09'),
      } },
      'meia-baixo': { nome: 'Meia guarda', ataques: {
        'RSP-07': A('POS-15', [['Ele abre a perna para se apoiar', 'TRA-08'], ['Ele tira o seu braço de baixo', 'RET-05']], 'PAS-08'),
        'TRA-08': A('POS-15', [['Ele fecha a base e baixa o quadril', 'RSP-07']], 'POS-08'),
      } },
    },
    // [reação, técnica, casa em que a pergunta não faz sentido]
    voltas: [['Ele começa a passar a guarda', 'RET-02'], ['Ele chega à meia guarda', 'RET-03', 'meia-baixo'], ['Ele chega aos cem quilos', 'FUG-03']],
  },
  cima: {
    casas: {
      'aberta-cima': { nome: 'Passar a guarda', ataques: {
        'PAS-02': A('PAS-04', [['Ele vira de joelhos', 'POS-09'], ['Ele recoloca os pés', 'PAS-06']], 'POS-04'),
        'PAS-03': A('PAS-01', [['Ele vira de bruços', 'POS-09'], ['Ele se afasta', 'PAS-02']], 'POS-04'),
        'PAS-11': A('PAS-01', [['Ele trava a meia guarda', 'POS-03'], ['Ele trava a meia guarda', 'PAS-08'], ['Ele vira de lado', 'TRA-06']], 'POS-04'),
        'PAS-09': A('PAS-12', [['Ele vira de bruços', 'TRA-06'], ['Ele recoloca a perna', 'PAS-02'], ['Ele abraça a sua perna', 'PAS-08']], 'POS-04'),
        'PAS-06': A('PAS-12', [['Ele prende a sua perna', 'PAS-08'], ['Ele vira de joelhos', 'TRA-06']], 'POS-04'),
        'PAS-07': A('PAS-01', [['Ele vira de joelhos', 'TRA-06'], ['Ele enquadra na sua cabeça', 'PAS-06']], 'POS-04'),
      } },
      'meia-cima': { nome: 'Meia guarda', ataques: {
        'PAS-05': A('POS-03', [['Ele fecha a guarda', 'PAS-04']], 'POS-04'),
        'PAS-08': A('POS-03', [['Ele vira de joelhos', 'TRA-06']], 'POS-04'),
      } },
      'cem-cima': { nome: 'Cem quilos', ataques: {
        'TRA-01': A('POS-04', [['Ele prende o seu pé', 'PAS-05'], ['Ele vira de costas para você', 'TRA-04']], 'POS-07'),
        'TRA-02': A('POS-04', [['Ele estica os braços e empurra', 'TRA-05'], ['Ele vira de bruços', 'POS-09']], 'POS-06'),
        'FIN-01': A('POS-04', [['Ele vira para o seu lado', 'FIN-02'], ['Ele vira para o seu lado', 'TRA-01']]),
        'FIN-13': A('POS-04', [['Ele tira o braço', 'FIN-01']]),
      } },
      'montada-cima': { nome: 'Montada', ataques: {
        'FIN-04': A('POS-07', [['Ele cola os braços ao corpo', 'FIN-06'], ['Ele cola os braços ao corpo', 'FIN-01'], ['Ele vira de joelhos', 'TRA-04'], ['Ele empilha', 'FIN-05']]),
        'FIN-06': A('POS-07', [['Ele empurra os seus cotovelos', 'FIN-04']]),
        'FIN-01': A('POS-07', [['Ele estica o braço', 'FIN-04']]),
        'TRA-03': A('POS-07', [['Ele vai para os joelhos', 'TRA-04']], 'POS-08'),
        'FIN-10': A('POS-07', [['Ele protege a garganta', 'FIN-01'], ['Ele protege a garganta', 'FIN-04'], ['Ele vira de lado', 'TRA-10']]),
      } },
      'costas-cima': { nome: 'Costas', ataques: {
        'FIN-07': A('POS-08', [['Ele leva os ombros ao chão', 'POS-07'], ['Ele defende o pescoço', 'FIN-11']]),
        'FIN-11': A('POS-08', [['Ele defende a gola', 'FIN-07'], ['Ele defende a gola', 'TRA-10']]),
      } },
    },
    voltas: [['Ele fecha a guarda', 'PAS-04'], ['Ele prende a sua perna na meia guarda', 'PAS-05', 'meia-cima'], ['Ele vira tartaruga', 'TRA-04']],
  },
};
