
import { createClient, type Session, type User } from '@supabase/supabase-js';
import { BillData, BillDetails, ProcessingStatus } from '../types';

// As credenciais do Supabase devem ser fornecidas como variáveis de ambiente.
// Isso é mais seguro e flexível para o deploy.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Verifica se as variáveis de ambiente foram definidas.
if (!supabaseUrl || !supabaseKey) {
  // Lança um erro claro se as credenciais não estiverem configuradas.
  // A aplicação irá parar, evitando comportamentos inesperados.
  throw new Error("As variáveis de ambiente SUPABASE_URL e SUPABASE_ANON_KEY não foram definidas.");
}


// Tipagem para o cliente Supabase, espelhando a estrutura da tabela 'bills'.
export interface Database {
  public: {
    Tables: {
      bills: {
        Row: {
          id: string;
          created_at: string;
          user_id: string;
          file_name: string;
          image_url: string | null;
          status: ProcessingStatus;
          details: BillDetails | null;
          error: string | null;
          discount_percentage: number | null;
        };
        Insert: {
          id?: string;
          user_id?: string; // Should be handled by RLS policy
          file_name: string;
          image_url?: string | null;
          status?: ProcessingStatus;
          details?: BillDetails | null;
          error?: string | null;
          discount_percentage?: number | null;
        };
        Update: {
          file_name?: string;
          image_url?: string | null;
          status?: ProcessingStatus;
          details?: BillDetails | null;
          error?: string | null;
          discount_percentage?: number | null;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
  };
}

const supabase = createClient<Database>(supabaseUrl, supabaseKey);

// Auth functions
export const auth = supabase.auth;

// Mapeia uma linha do banco de dados para o tipo BillData da aplicação.
const mapRowToBillData = (row: Database['public']['Tables']['bills']['Row']): BillData => ({
  id: row.id,
  fileName: row.file_name,
  imageUrl: row.image_url ?? '',
  status: row.status,
  details: row.details ?? undefined,
  error: row.error ?? undefined,
  discountPercentage: row.discount_percentage ?? 0,
});

/**
 * Busca todas as faturas do usuário logado, ordenadas pela data de criação.
 * RLS deve estar habilitada para garantir que apenas as faturas do usuário sejam retornadas.
 */
export const fetchBills = async (): Promise<BillData[]> => {
  const { data, error } = await supabase
    .from('bills')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching bills:', error);
    throw new Error('Não foi possível carregar as faturas.');
  }
  return data.map(mapRowToBillData);
};

/**
 * Cria um novo registro de fatura no banco com status 'processing'.
 * RLS deve garantir que o user_id seja preenchido com o id do usuário logado.
 */
export const createBill = async (fileName: string): Promise<BillData> => {
  const { data, error } = await supabase
    .from('bills')
    .insert({ file_name: fileName, status: ProcessingStatus.PROCESSING })
    .select()
    .single();

  if (error || !data) {
    console.error('Error creating bill:', error);
    throw new Error('Não foi possível criar a fatura no banco de dados.');
  }
  return mapRowToBillData(data);
};

/**
 * Atualiza uma fatura existente com novos dados (status, detalhes, erro, etc.).
 * RLS deve garantir que o usuário só possa atualizar suas próprias faturas.
 */
export const updateBill = async (
  billId: string,
  updateData: Database['public']['Tables']['bills']['Update']
): Promise<BillData> => {
  const { data, error } = await supabase
    .from('bills')
    .update(updateData)
    .eq('id', billId)
    .select()
    .single();

  if (error || !data) {
    console.error(`Error updating bill ${billId}:`, error);
    throw new Error('Não foi possível atualizar a fatura.');
  }
  return mapRowToBillData(data);
};

/**
 * Exclui uma fatura do banco de dados.
 * RLS deve garantir que o usuário só possa excluir suas próprias faturas.
 */
export const deleteBill = async (billId: string): Promise<void> => {
  // Adicionamos .select() para obter as linhas excluídas. Se a matriz estiver vazia,
  // mas não houve erro, pode ser um problema de RLS impedindo a exclusão.
  const { data, error } = await supabase
    .from('bills')
    .delete()
    .eq('id', billId)
    .select();

  if (error) {
    console.error(`Error deleting bill ${billId}:`, error);
    throw new Error('Não foi possível excluir a fatura.');
  }

  // Se o Supabase não retornar erro, mas também não excluir nada, é uma falha silenciosa.
  // Esta é uma verificação defensiva contra políticas de RLS mal configuradas.
  if (!data || data.length === 0) {
      console.warn(`Attempted to delete bill ${billId}, but no rows were affected. This might be an RLS policy issue.`);
      throw new Error('A exclusão falhou. A fatura não foi encontrada ou você não tem permissão para excluí-la.');
  }
};