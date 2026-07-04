import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MusicService } from '../music/music.service';
import { CreateExerciseDto } from './dto/create-exercise.dto';

@Injectable()
export class ExercisesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly music: MusicService,
  ) {}

  async create(dto: CreateExerciseDto) {
    // Valida e normaliza cada nota dos passos via dominio musical.
    const orders = new Set<number>();
    const steps = dto.steps.map((step) => {
      if (orders.has(step.order)) {
        throw new BadRequestException(
          `Ordem de passo duplicada: ${step.order}.`,
        );
      }
      orders.add(step.order);
      return {
        order: step.order,
        note: this.music.normalizeNote(step.note),
        octave: step.octave,
        durationMs: step.durationMs ?? null,
        label: step.label ?? null,
      };
    });

    const scaleRoot = dto.scaleRoot
      ? this.music.normalizeNote(dto.scaleRoot)
      : null;

    return this.prisma.exercise.create({
      data: {
        name: dto.name,
        description: dto.description ?? null,
        scaleRoot,
        scaleType: dto.scaleType ?? null,
        toleranceCents: dto.toleranceCents ?? 25,
        warningCents: dto.warningCents ?? 50,
        steps: {
          create: steps,
        },
      },
      include: { steps: { orderBy: { order: 'asc' } } },
    });
  }

  async findAll() {
    return this.prisma.exercise.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        steps: { orderBy: { order: 'asc' } },
        _count: { select: { steps: true, sessions: true } },
      },
    });
  }

  async findOne(id: string) {
    const exercise = await this.prisma.exercise.findUnique({
      where: { id },
      include: { steps: { orderBy: { order: 'asc' } } },
    });
    if (!exercise) {
      throw new NotFoundException(`Exercicio ${id} nao encontrado.`);
    }
    return exercise;
  }
}
