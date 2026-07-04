import { randomUUID } from 'crypto';

/**
 * Implementacao minima em memoria do PrismaService, cobrindo apenas os
 * metodos usados no fluxo de sessao. Permite testes de integracao da API
 * sem precisar de um PostgreSQL real.
 */
export class InMemoryPrisma {
  private exercises = new Map<string, any>();
  private sessions = new Map<string, any>();
  private measurementsStore: any[] = [];
  private results = new Map<string, any>();

  // ----- lifecycle (OnModuleInit/Destroy) -----
  async onModuleInit() {}
  async onModuleDestroy() {}
  async $connect() {}
  async $disconnect() {}
  async $queryRaw() {
    return [{ '?column?': 1 }];
  }

  async $transaction(promises: Promise<any>[]) {
    return Promise.all(promises);
  }

  // Helper para popular um exercicio nos testes.
  seedExercise(exercise: any) {
    const id = exercise.id ?? randomUUID();
    this.exercises.set(id, { ...exercise, id });
    return this.exercises.get(id);
  }

  exercise = {
    findUnique: async ({ where }: any) => {
      return this.exercises.get(where.id) ?? null;
    },
  };

  vocalSession = {
    create: async ({ data, include }: any) => {
      const id = randomUUID();
      const targetNotes = (data.targetNotes?.createMany?.data ?? []).map(
        (tn: any) => ({ id: randomUUID(), sessionId: id, ...tn }),
      );
      const session = {
        id,
        userId: data.userId ?? null,
        exerciseId: data.exerciseId ?? null,
        status: data.status,
        scaleRoot: data.scaleRoot ?? null,
        scaleType: data.scaleType ?? null,
        toleranceCents: data.toleranceCents,
        warningCents: data.warningCents,
        startedAt: new Date(),
        finishedAt: null,
      };
      this.sessions.set(id, { ...session, targetNotes });
      const stored = this.sessions.get(id);
      return include?.targetNotes ? stored : session;
    },

    findUnique: async ({ where, include }: any) => {
      const session = this.sessions.get(where.id);
      if (!session) return null;
      const out = { ...session };
      if (include?.result) {
        out.result = this.results.get(where.id) ?? null;
      }
      return out;
    },

    update: async ({ where, data }: any) => {
      const session = this.sessions.get(where.id);
      if (!session) throw new Error('session not found');
      Object.assign(session, data);
      return session;
    },
  };

  vocalMeasurement = {
    createMany: async ({ data }: any) => {
      const rows = Array.isArray(data) ? data : [data];
      for (const row of rows) {
        this.measurementsStore.push({ id: randomUUID(), ...row });
      }
      return { count: rows.length };
    },

    findMany: async ({ where, orderBy }: any) => {
      let rows = this.measurementsStore.filter(
        (m) => m.sessionId === where.sessionId,
      );
      if (orderBy?.timestampMs) {
        rows = [...rows].sort((a, b) => a.timestampMs - b.timestampMs);
      }
      return rows;
    },
  };

  sessionResult = {
    upsert: async ({ where, create, update }: any) => {
      const existing = this.results.get(where.sessionId);
      const result = existing
        ? { ...existing, ...update }
        : { id: randomUUID(), ...create };
      this.results.set(where.sessionId, result);
      return result;
    },
  };
}
