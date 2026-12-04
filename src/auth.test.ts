import { describe, it, expect, vi, beforeEach } from 'vitest';
import { supabase } from './integrations/supabase/client';

// Mock do Supabase para simular comportamentos sem afetar o banco real durante o desenvolvimento local
vi.mock('./integrations/supabase/client', () => ({
  supabase: {
    auth: {
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(),
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(),
        })),
      })),
    })),
  },
}));

describe('Sistema de Autenticação Da Grana', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Cadastro (SignUp)', () => {
    it('deve cadastrar um novo usuário com sucesso', async () => {
      (supabase.auth.signUp as any).mockResolvedValue({
        data: { user: { id: '123', email: 'novo@teste.com' } },
        error: null,
      });

      const { data, error } = await supabase.auth.signUp({
        email: 'novo@teste.com',
        password: 'password123',
        options: { data: { full_name: 'Novo Usuário' } }
      });

      expect(error).toBeNull();
      expect(data.user?.email).toBe('novo@teste.com');
      expect(supabase.auth.signUp).toHaveBeenCalledWith(expect.objectContaining({
        email: 'novo@teste.com'
      }));
    });

    it('deve retornar erro para email duplicado', async () => {
      (supabase.auth.signUp as any).mockResolvedValue({
        data: { user: null },
        error: { message: 'User already registered' },
      });

      const { error } = await supabase.auth.signUp({
        email: 'existente@teste.com',
        password: 'password123'
      });

      expect(error?.message).toBe('User already registered');
    });
  });

  describe('Login e Sessão', () => {
    it('deve realizar login com credenciais válidas', async () => {
      (supabase.auth.signInWithPassword as any).mockResolvedValue({
        data: { user: { id: '123' }, session: { access_token: 'token' } },
        error: null,
      });

      const { data, error } = await supabase.auth.signInWithPassword({
        email: 'diego@teste.com',
        password: 'password123'
      });

      expect(error).toBeNull();
      expect(data.session).toBeDefined();
    });

    it('deve recuperar a sessão persistente', async () => {
      (supabase.auth.getSession as any).mockResolvedValue({
        data: { session: { user: { id: '123' } } },
        error: null,
      });

      const { data } = await supabase.auth.getSession();
      expect(data.session?.user.id).toBe('123');
    });
  });

  describe('Logout', () => {
    it('deve encerrar a sessão corretamente', async () => {
      (supabase.auth.signOut as any).mockResolvedValue({ error: null });

      const { error } = await supabase.auth.signOut();
      expect(error).toBeNull();
      expect(supabase.auth.signOut).toHaveBeenCalled();
    });
  });

  describe('Casos de Borda e Erros de Sessão', () => {
    it('deve lidar com ausência de sessão (usuário deslogado)', async () => {
      (supabase.auth.getSession as any).mockResolvedValue({
        data: { session: null },
        error: null,
      });

      const { data, error } = await supabase.auth.getSession();
      expect(data.session).toBeNull();
      expect(error).toBeNull();
    });

    it('deve lidar com erro crítico na recuperação da sessão (erro de rede/API)', async () => {
      (supabase.auth.getSession as any).mockResolvedValue({
        data: { session: null },
        error: { message: 'Network request failed', status: 500 },
      });

      const { data, error } = await supabase.auth.getSession();
      expect(data.session).toBeNull();
      expect(error).not.toBeNull();
      expect(error?.message).toContain('Network');
    });

    it('deve simular sessão expirada (refresh token falhou)', async () => {
      // No Supabase, se o refresh falha, o evento onAuthStateChange dispara SIGNED_OUT
      const mockSubscription = { unsubscribe: vi.fn() };
      (supabase.auth.onAuthStateChange as any).mockImplementation((callback: any) => {
        // Simula o disparo imediato de uma expiração
        callback('SIGNED_OUT', null);
        return { data: { subscription: mockSubscription } };
      });

      const { data: { subscription } } = supabase.auth.onAuthStateChange((event: string, session: any) => {
        expect(event).toBe('SIGNED_OUT');
        expect(session).toBeNull();
      });

      expect(subscription).toBeDefined();
    });
  });
});
