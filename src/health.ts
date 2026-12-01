export interface CollectorStatus {
  status: 'ok';
}

export function getCollectorStatus(): CollectorStatus {
  return { status: 'ok' };
}
