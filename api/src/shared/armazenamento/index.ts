export {
  ARMAZENAMENTO_ADAPTADOR,
  normalizarCaminhoRelativo,
  type AdaptadorArmazenamento,
  type ArquivoAberto,
  type ModoArmazenamento,
  type OpcoesGravacao,
} from './armazenamento.interface';
export { AdaptadorArmazenamentoLocal } from './armazenamento-local.adaptador';
export {
  AdaptadorArmazenamentoGcs,
  type ArquivoGcsMinimo,
  type BucketGcsMinimo,
  type ClienteGcsMinimo,
  type ConfigArmazenamentoGcs,
} from './armazenamento-gcs.adaptador';
export {
  criarAdaptadorArmazenamento,
  interpretarModoArmazenamento,
  type EnvArmazenamento,
} from './armazenamento.factory';
export { ArmazenamentoModule } from './armazenamento.module';
