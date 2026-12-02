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
  AdaptadorArmazenamentoS3,
  validarUrlEndpointS3,
  type ClienteS3Minimo,
  type ConfigArmazenamentoS3,
} from './armazenamento-s3.adaptador';
export {
  criarAdaptadorArmazenamento,
  interpretarForcePathStyle,
  interpretarModoArmazenamento,
  type ClientesArmazenamentoTeste,
  type EnvArmazenamento,
} from './armazenamento.factory';
export { ArmazenamentoModule } from './armazenamento.module';
