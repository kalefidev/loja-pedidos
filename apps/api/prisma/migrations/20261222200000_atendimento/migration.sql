-- Só adição: colunas opcionais em pedidos e a tabela de tentativas de consulta.
ALTER TABLE "pedidos" ADD COLUMN "emailContato" TEXT,
ADD COLUMN "chaveAtendimento" TEXT;

CREATE UNIQUE INDEX "pedidos_chaveAtendimento_key" ON "pedidos"("chaveAtendimento");

CREATE TABLE "tentativas_consulta" (
    "id" SERIAL NOT NULL,
    "chave" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tentativas_consulta_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "tentativas_consulta_chave_criadoEm_idx" ON "tentativas_consulta"("chave", "criadoEm");
