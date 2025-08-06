
export const ProcessingStatus = {
  PROCESSING: 'processing',
  SUCCESS: 'success',
  ERROR: 'error',
} as const;

export type ProcessingStatus = typeof ProcessingStatus[keyof typeof ProcessingStatus];


export interface BillDetails {
  nomeCliente: string;
  endereco: string;
  numeroInstalacao: string;
  mesReferencia: string;
  valorTotal: number;
  energiaEletricaKWh: number;
  energiaCompensadaKWh: number;
  precoUnitarioKWh: number;
  saldoGeracaoKWh: number;
}

export interface BillData {
  id: string;
  fileName: string;
  imageUrl: string;
  status: ProcessingStatus;
  details?: BillDetails;
  error?: string;
  discountPercentage?: number;
}