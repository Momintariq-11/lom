import type { ProductionStage } from '../lib/factoryEngine';

/** Production stages in floor order, with their token colour (shared by board, dashboard and reports). */
export const STAGES: { id: ProductionStage; color: string }[] = [
  { id: 'grey_cloth', color: 'var(--stage-grey-cloth)' },
  { id: 'knitting', color: 'var(--stage-knitting)' },
  { id: 'dyeing', color: 'var(--stage-dyeing)' },
  { id: 'received_dyeing', color: 'var(--stage-received-dyeing)' },
  { id: 'pressing', color: 'var(--stage-pressing)' },
  { id: 'cutting', color: 'var(--stage-cutting)' },
  { id: 'packaging', color: 'var(--stage-packaging)' },
  { id: 'ready_sold', color: 'var(--stage-ready)' },
];
