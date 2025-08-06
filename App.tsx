
import React, { useState, useCallback, useEffect } from 'react';
import type { Session } from '@supabase/supabase-js';
import FileUpload from './components/FileUpload';
import Dashboard from './components/Dashboard';
import BillDetailsCard from './components/BillDetailsCard';
import Auth from './components/Auth';
import { extractBillDataFromImage } from './services/geminiService';
import { fetchBills, createBill, updateBill, deleteBill, auth } from './services/supabaseService';
import { BillData, ProcessingStatus, BillDetails } from './types';
import { BoltIcon } from './components/Icons';
import Spinner from './components/Spinner';

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [bills, setBills] = useState<BillData[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [appError, setAppError] = useState<string | null>(null);

  useEffect(() => {
    // Check initial session state
    auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setIsLoading(false);
    });

    // Listen for auth state changes (login, logout)
    const { data: { subscription } } = auth.onAuthStateChange((_event, session) => {
      setSession(session);
      // Clear bills on logout
      if (_event === 'SIGNED_OUT') {
        setBills([]);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const loadBills = async () => {
      if (!session) return;
      try {
        setAppError(null);
        setIsLoading(true);
        const fetchedBills = await fetchBills();
        setBills(fetchedBills);
      } catch (err) {
        console.error("Failed to load bills:", err);
        setAppError("Não foi possível carregar as faturas. Verifique a configuração do Supabase e sua conexão.");
      } finally {
        setIsLoading(false);
      }
    };
    loadBills();
  }, [session]);

  const handleFileUpload = useCallback(async (files: FileList) => {
    setIsProcessing(true);
    const processingPromises = Array.from(files).map(async (file) => {
      let dbId: string | null = null;
      try {
        const newDbBill = await createBill(file.name);
        dbId = newDbBill.id;
        setBills(prev => [newDbBill, ...prev].sort((a,b) => new Date(b.id).getTime() - new Date(a.id).getTime()));

        const details = await extractBillDataFromImage(file);
        const successUpdate = { status: ProcessingStatus.SUCCESS, details };
        const updatedBill = await updateBill(dbId, successUpdate);
        setBills(prev => prev.map(b => b.id === dbId ? updatedBill : b));
      } catch (err) {
        console.error(`Error processing ${file.name}:`, err);
        const errorMessage = (err && typeof err === 'object' && 'message' in err) ? String((err as any).message) : "Erro desconhecido";
        
        if (dbId) {
          const errorUpdate = { status: ProcessingStatus.ERROR, error: errorMessage };
          try {
            const updatedBill = await updateBill(dbId, errorUpdate);
            setBills(prev => prev.map(b => b.id === dbId ? updatedBill : b));
          } catch (updateError) {
             console.error(`Failed to update bill ${dbId} with error state:`, updateError);
          }
        }
      }
    });

    await Promise.allSettled(processingPromises);
    setIsProcessing(false);
  }, []);

  const handleBillDiscountChange = async (billId: string, value: number) => {
    const clampedValue = Math.max(0, Math.min(100, value));
    const finalValue = isNaN(clampedValue) ? 0 : clampedValue;

    const originalBills = bills;
    setBills(prevBills => prevBills.map(bill => bill.id === billId ? { ...bill, discountPercentage: finalValue } : bill));

    try {
      await updateBill(billId, { discount_percentage: finalValue });
    } catch (error) {
      console.error("Failed to update discount:", error);
      setBills(originalBills);
    }
  };

  const handleBillUpdate = async (billId: string, details: BillDetails) => {
    const originalBills = [...bills];
    setBills(prev => prev.map(b => 
        b.id === billId ? { ...b, details } : b
    ));

    try {
        await updateBill(billId, { details });
    } catch (error) {
        console.error("Failed to update bill:", error);
        setAppError("Não foi possível atualizar a fatura. Tente novamente.");
        setBills(originalBills); // Revert on error
    }
  };


  const handleBillDelete = async (billId: string) => {
    const billToDelete = bills.find(b => b.id === billId);
    if (!billToDelete) return;

    // A confirmação do usuário (`window.confirm`) foi removida porque
    // o ambiente de execução ("sandbox") a estava bloqueando, impedindo a exclusão.
    // A exclusão agora é iniciada imediatamente ao clicar.
    const originalBills = [...bills];
    // Atualização otimista da UI
    setBills(prevBills => prevBills.filter(bill => bill.id !== billId));

    try {
      await deleteBill(billId);
    } catch (error) {
      console.error("Failed to delete bill:", error);
      // Usa a mensagem de erro específica do serviço para melhor feedback
      const errorMessage = error instanceof Error ? error.message : "Não foi possível excluir a fatura. Tente novamente.";
      setAppError(errorMessage);
      // Reverte em caso de erro
      setBills(originalBills);
    }
  };

  const handleLogout = async () => {
    const { error } = await auth.signOut();
    if (error) {
        setAppError("Falha ao sair. Tente novamente.");
    }
  }

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="text-center py-16 px-6">
          <Spinner className="mx-auto h-12 w-12 text-indigo-500" />
          <h3 className="mt-4 text-xl font-semibold text-slate-800 dark:text-slate-200">Carregando...</h3>
        </div>
      );
    }

    if (appError) {
       return (
        <div className="text-center py-16 px-6 bg-red-50 dark:bg-red-900/20 border-2 border-dashed border-red-300 dark:border-red-700 rounded-lg">
            <h3 className="text-xl font-semibold text-red-800 dark:text-red-200">Ocorreu um Erro</h3>
            <p className="mt-1 text-base text-red-600 dark:text-red-300">{appError}</p>
        </div>
       )
    }
    
    // Render dashboard and bill management UI
    return (
        <>
            <section id="upload" className="mb-12">
              <FileUpload onFileUpload={handleFileUpload} isProcessing={isProcessing} />
            </section>
            
            {(bills.length === 0 && !isProcessing) && (
              <div className="text-center py-16 px-6 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-lg">
                <BoltIcon className="mx-auto h-12 w-12 text-slate-400" />
                <h3 className="mt-2 text-xl font-semibold text-slate-800 dark:text-slate-200">Pronto para começar</h3>
                <p className="mt-1 text-base text-slate-500 dark:text-slate-400">Envie uma ou mais faturas para que a IA extraia os dados e gere sua análise.</p>
              </div>
            )}

            {bills.length > 0 && (
                <>
                    <section id="dashboard" className="mb-12">
                      <Dashboard bills={bills} />
                    </section>
                    
                    <section id="bill-details">
                      <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-200 mb-6">Faturas Enviadas</h2>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        {bills.map(bill => <BillDetailsCard key={bill.id} bill={bill} onDiscountChange={handleBillDiscountChange} onDelete={handleBillDelete} onUpdate={handleBillUpdate} />)}
                      </div>
                    </section>
                </>
            )}
        </>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-sans">
      <header className="bg-white/70 dark:bg-slate-800/70 backdrop-blur-lg sticky top-0 z-10 border-b border-slate-200 dark:border-slate-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <BoltIcon className="h-8 w-8 text-indigo-500" />
              <h1 className="ml-3 text-2xl font-bold text-slate-800 dark:text-slate-200">Análise de Contas</h1>
            </div>
            {session && (
                <div className="flex items-center">
                    <span className="text-sm text-slate-600 dark:text-slate-400 mr-4 hidden sm:block">{session.user.email}</span>
                    <button 
                        onClick={handleLogout}
                        className="px-3 py-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-100 dark:bg-indigo-900/50 rounded-md hover:bg-indigo-200 dark:hover:bg-indigo-900"
                    >
                        Sair
                    </button>
                </div>
            )}
          </div>
        </div>
      </header>
      
      <main className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {!session ? <Auth /> : renderContent()}
      </main>

      <footer className="text-center py-4 mt-8">
        <p className="text-sm text-slate-500 dark:text-slate-400">Powered by Google Gemini API</p>
      </footer>
    </div>
  );
}

export default App;