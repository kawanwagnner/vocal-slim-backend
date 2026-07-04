-- CreateEnum
CREATE TYPE "ScaleType" AS ENUM ('MAJOR', 'MINOR');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('ACTIVE', 'FINISHED', 'ABANDONED');

-- CreateEnum
CREATE TYPE "MeasurementStatus" AS ENUM ('IN_TUNE', 'TOO_LOW', 'TOO_HIGH', 'UNSTABLE', 'SILENCE');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT,
    "displayName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercises" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "scaleRoot" TEXT,
    "scaleType" "ScaleType",
    "toleranceCents" INTEGER NOT NULL DEFAULT 25,
    "warningCents" INTEGER NOT NULL DEFAULT 50,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exercises_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_steps" (
    "id" UUID NOT NULL,
    "exerciseId" UUID NOT NULL,
    "order" INTEGER NOT NULL,
    "note" TEXT NOT NULL,
    "octave" INTEGER NOT NULL,
    "durationMs" INTEGER,
    "label" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exercise_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vocal_sessions" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "exerciseId" UUID,
    "status" "SessionStatus" NOT NULL DEFAULT 'ACTIVE',
    "scaleRoot" TEXT,
    "scaleType" "ScaleType",
    "toleranceCents" INTEGER NOT NULL DEFAULT 25,
    "warningCents" INTEGER NOT NULL DEFAULT 50,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vocal_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "target_notes" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "order" INTEGER NOT NULL,
    "note" TEXT NOT NULL,
    "octave" INTEGER NOT NULL,
    "durationMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "target_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vocal_measurements" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "timestampMs" INTEGER NOT NULL,
    "frequencyHz" DOUBLE PRECISION NOT NULL,
    "detectedNote" TEXT,
    "detectedOctave" INTEGER,
    "centsDeviation" DOUBLE PRECISION,
    "targetNote" TEXT,
    "targetOctave" INTEGER,
    "status" "MeasurementStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vocal_measurements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_results" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "totalMeasurements" INTEGER NOT NULL,
    "timeInTuneMs" INTEGER NOT NULL,
    "timeTooHighMs" INTEGER NOT NULL,
    "timeTooLowMs" INTEGER NOT NULL,
    "timeUnstableMs" INTEGER NOT NULL,
    "timeSilenceMs" INTEGER NOT NULL,
    "accuracyPercent" DOUBLE PRECISION NOT NULL,
    "averageDeviationCents" DOUBLE PRECISION NOT NULL,
    "maxDeviationCents" DOUBLE PRECISION NOT NULL,
    "noteStability" DOUBLE PRECISION NOT NULL,
    "inKey" BOOLEAN NOT NULL,
    "inKeyPercent" DOUBLE PRECISION NOT NULL,
    "summary" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "session_results_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "exercise_steps_exerciseId_idx" ON "exercise_steps"("exerciseId");

-- CreateIndex
CREATE UNIQUE INDEX "exercise_steps_exerciseId_order_key" ON "exercise_steps"("exerciseId", "order");

-- CreateIndex
CREATE INDEX "vocal_sessions_userId_idx" ON "vocal_sessions"("userId");

-- CreateIndex
CREATE INDEX "vocal_sessions_status_idx" ON "vocal_sessions"("status");

-- CreateIndex
CREATE INDEX "target_notes_sessionId_idx" ON "target_notes"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "target_notes_sessionId_order_key" ON "target_notes"("sessionId", "order");

-- CreateIndex
CREATE INDEX "vocal_measurements_sessionId_idx" ON "vocal_measurements"("sessionId");

-- CreateIndex
CREATE INDEX "vocal_measurements_sessionId_timestampMs_idx" ON "vocal_measurements"("sessionId", "timestampMs");

-- CreateIndex
CREATE UNIQUE INDEX "session_results_sessionId_key" ON "session_results"("sessionId");

-- AddForeignKey
ALTER TABLE "exercise_steps" ADD CONSTRAINT "exercise_steps_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vocal_sessions" ADD CONSTRAINT "vocal_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vocal_sessions" ADD CONSTRAINT "vocal_sessions_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "exercises"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "target_notes" ADD CONSTRAINT "target_notes_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "vocal_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vocal_measurements" ADD CONSTRAINT "vocal_measurements_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "vocal_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_results" ADD CONSTRAINT "session_results_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "vocal_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
