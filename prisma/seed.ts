import { PrismaClient, ScaleType } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Seed inicial: cria alguns exercicios de exemplo para o MVP.
 * Idempotente: nao duplica se ja existir exercicio com o mesmo nome.
 */
async function main() {
  const exercises = [
    {
      name: 'Escala de Do maior (ascendente)',
      description: 'Cante a escala de Do maior de C4 ate C5.',
      scaleRoot: 'C',
      scaleType: ScaleType.MAJOR,
      toleranceCents: 25,
      warningCents: 50,
      steps: [
        { order: 0, note: 'C', octave: 4, durationMs: 1500, label: 'Do' },
        { order: 1, note: 'D', octave: 4, durationMs: 1500, label: 'Re' },
        { order: 2, note: 'E', octave: 4, durationMs: 1500, label: 'Mi' },
        { order: 3, note: 'F', octave: 4, durationMs: 1500, label: 'Fa' },
        { order: 4, note: 'G', octave: 4, durationMs: 1500, label: 'Sol' },
        { order: 5, note: 'A', octave: 4, durationMs: 1500, label: 'La' },
        { order: 6, note: 'B', octave: 4, durationMs: 1500, label: 'Si' },
        { order: 7, note: 'C', octave: 5, durationMs: 1500, label: 'Do' },
      ],
    },
    {
      name: 'Nota sustentada A4',
      description: 'Segure a nota La (A4 = 440 Hz) afinado pelo maior tempo possivel.',
      scaleRoot: null,
      scaleType: null,
      toleranceCents: 20,
      warningCents: 45,
      steps: [{ order: 0, note: 'A', octave: 4, durationMs: 5000, label: 'La' }],
    },
    {
      name: 'Triade de La menor',
      description: 'Cante a triade A - C - E na tonalidade de La menor.',
      scaleRoot: 'A',
      scaleType: ScaleType.MINOR,
      toleranceCents: 25,
      warningCents: 50,
      steps: [
        { order: 0, note: 'A', octave: 3, durationMs: 2000 },
        { order: 1, note: 'C', octave: 4, durationMs: 2000 },
        { order: 2, note: 'E', octave: 4, durationMs: 2000 },
      ],
    },
  ];

  for (const ex of exercises) {
    const existing = await prisma.exercise.findFirst({
      where: { name: ex.name },
    });
    if (existing) {
      console.log(`Exercicio ja existe, pulando: ${ex.name}`);
      continue;
    }
    const { steps, ...data } = ex;
    const created = await prisma.exercise.create({
      data: { ...data, steps: { create: steps } },
    });
    console.log(`Exercicio criado: ${created.name} (${created.id})`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
