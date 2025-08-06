import { GoogleGenAI, Type } from "@google/genai";
import { BillDetails } from '../types';

const billSchema = {
  type: Type.OBJECT,
  properties: {
    nomeCliente: { type: Type.STRING, description: "O nome completo do cliente." },
    endereco: { type: Type.STRING, description: "O endereço completo da instalação." },
    numeroInstalacao: { type: Type.STRING, description: "O número da instalação ou código do cliente." },
    mesReferencia: { type: Type.STRING, description: "O mês e ano de referência da fatura, como 'JAN/2024'." },
    valorTotal: { type: Type.NUMBER, description: "O valor total a pagar em Reais (R$)." },
    energiaEletricaKWh: { type: Type.NUMBER, description: "A quantidade de 'Energia Elétrica kWh' consumida. É o consumo faturado da rede, não um total." },
    energiaCompensadaKWh: { type: Type.NUMBER, description: "A quantidade de energia injetada/compensada (Geração Distribuída) em kWh. Se não houver, o valor deve ser 0." },
    precoUnitarioKWh: { type: Type.NUMBER, description: "O preço unitário do kWh (tarifa 'TE'), sem impostos. Geralmente é o primeiro valor na tabela de itens faturados." },
    saldoGeracaoKWh: { type: Type.NUMBER, description: "O saldo de crédito de energia em kWh para o próximo mês (pode estar como 'Saldo Mês Seguinte' ou 'Crédito de Energia'). Se não existir, o valor é 0."}
  },
  required: ["nomeCliente", "endereco", "numeroInstalacao", "mesReferencia", "valorTotal", "energiaEletricaKWh", "energiaCompensadaKWh", "precoUnitarioKWh", "saldoGeracaoKWh"]
};

/**
 * Converts a File object to a base64 string.
 */
const fileToGenerativePart = async (file: File) => {
    const base64EncodedDataPromise = new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            if (typeof reader.result === 'string') {
                resolve(reader.result.split(',')[1]);
            }
        };
        reader.readAsDataURL(file);
    });
    return {
        inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
    };
};


export const extractBillDataFromImage = async (imageFile: File): Promise<BillDetails> => {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

    const model = 'gemini-2.5-flash';
    const prompt = `Contexto: Você é um especialista em analisar contas de energia elétrica do Brasil. Sua tarefa é extrair dados de um arquivo (imagem ou PDF) de forma precisa e estruturada.

**Schema de Extração:** Siga estritamente o schema JSON fornecido.

**Regras Críticas para Extração:**

1.  **Regra de Ouro para Números (Formato Brasileiro):**
    *   **PONTO (.)** é SEMPRE um separador de milhar. IGNORE-O ao extrair o número. (Exemplo: \`1.234\` deve ser extraído como \`1234\`).
    *   **VÍRGULA (,)** é SEMPRE o separador decimal. (Exemplo: \`12,34\` deve ser extraído como \`12.34\`).
    *   **NÃO CONFUNDA AS REGRAS.** \`2.831\` é \`2831\`. \`2,831\` é \`2.831\`.

2.  **Identificação Precisa dos Campos:**
    *   \`energiaEletricaKWh\`: Corresponde ao item "Energia Elétrica kWh" ou "Consumo - TUSD kWh". É o consumo que vem da rede elétrica da distribuidora. NÃO é o total de energia.
    *   \`energiaCompensadaKWh\`: Corresponde ao item "Energia injetada HFP" ou "Energia Compensada GD I". É a energia que o seu sistema de geração (ex: solar) enviou para a rede. Se não existir, o valor é \`0\`.
    *   \`precoUnitarioKWh\`: É a **Tarifa de Energia (TE)** sem impostos. **NÃO** use a tarifa TUSD. Na tabela de faturamento, procure a linha "Energia Elétrica" e use o valor da coluna "Tarifa (R$)" ou "Preço Unitário". Extraia somente o número, com alta precisão decimal.
    *   \`valorTotal\`: É o valor final "Total a Pagar" da fatura.
    *   \`saldoGeracaoKWh\`: Procure por termos como "Saldo em kWh para o mês seguinte", "Crédito de Energia para Mês Seguinte", ou "Saldo acumulado em kWh". Se não houver, o valor é \`0\`.

**Processo:**
Analise o arquivo da conta de energia e preencha o schema JSON com os valores correspondentes, seguindo as regras acima com MÁXIMA atenção. Verifique novamente cada campo antes de gerar a resposta para garantir que o valor correto foi atribuído ao campo correto.`;

    try {
        const imagePart = await fileToGenerativePart(imageFile);
        const response = await ai.models.generateContent({
            model: model,
            contents: { parts: [{ text: prompt }, imagePart] },
            config: {
                responseMimeType: "application/json",
                responseSchema: billSchema,
            },
        });
        
        const jsonText = response.text.trim();
        // In case the model wraps the JSON in markdown code fences
        const cleanJsonText = jsonText.replace(/^```json\s*/, '').replace(/```$/, '');
        const parsedJson = JSON.parse(cleanJsonText);
        return parsedJson as BillDetails;

    } catch (error) {
        console.error("Error extracting bill data:", error);
        if (error instanceof Error) {
            throw new Error(`A IA não conseguiu analisar este arquivo. Verifique se a imagem está nítida ou tente novamente. (Detalhe: ${error.message})`);
        }
        throw new Error("Ocorreu um erro desconhecido ao processar o arquivo da fatura.");
    }
};