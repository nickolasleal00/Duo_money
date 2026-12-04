import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { action, email, code, password } = await req.json();

    if (action === "request") {
      if (!email) throw new Error("Email é obrigatório");

      // Check if user exists
      console.log("Searching for password-reset user");
      const { data: userList, error: userError } = await supabase.auth.admin.listUsers();
      if (userError) console.error("Error listing users:", userError);
      
      const existingUser = userList?.users.find(u => u.email?.toLowerCase() === email.toLowerCase().trim());
      console.log(`User found: ${existingUser ? "Yes" : "No"}`);
      
      if (existingUser) {
        // Generate 6-digit code
        const buf = new Uint32Array(1); crypto.getRandomValues(buf);
        const resetCode = (100000 + (buf[0] % 900000)).toString();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

        const { error: insertError } = await supabase
          .from("password_resets")
          .insert({
            email,
            code: resetCode,
            expires_at: expiresAt.toISOString(),
          });

        if (insertError) throw insertError;

        // Send email logic
        const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
        let status = "simulated";
        let errorMsg = null;
        
        if (RESEND_API_KEY) {
          try {
            const res = await fetch("https://api.resend.com/emails", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${RESEND_API_KEY}`,
              },
              body: JSON.stringify({
                from: "DaGrana <noreply@dagrana.diegoangelos.com.br>",
                to: [email],
                subject: "Seu código de recuperação - DaGrana",
                html: `
                  <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #eee; padding: 20px; border-radius: 12px;">
                    <h2 style="color: #333; text-align: center;">Recuperação de Senha</h2>
                    <p>Olá,</p>
                    <p>Você solicitou a recuperação de sua senha no aplicativo <strong>DaGrana</strong>.</p>
                    <p>Use o código abaixo para prosseguir com a redefinição:</p>
                    <div style="background: #f8fafc; padding: 25px; text-align: center; font-size: 36px; font-weight: 800; letter-spacing: 8px; margin: 25px 0; border-radius: 12px; border: 2px solid #e2e8f0; color: #0f172a;">
                      ${resetCode}
                    </div>
                    <p style="color: #64748b; font-size: 14px; text-align: center;">Este código expira em 10 minutos.</p>
                    <p style="color: #94a3b8; font-size: 13px;">Se você não solicitou isso, ignore este email com segurança.</p>
                    <hr style="border: none; border-top: 1px solid #f1f5f9; margin: 25px 0;" />
                    <p style="color: #94a3b8; font-size: 11px; text-align: center;">DaGrana - Gestão Financeira Inteligente</p>
                  </div>
                `,
              }),
            });
            
            if (!res.ok) {
              status = "failed";
              errorMsg = await res.text();
              console.error("Error sending email via Resend:", errorMsg);
            } else {
              status = "sent";
              console.log("Recovery email sent");
            }
          } catch (e: any) {
            status = "failed";
            errorMsg = e.message;
            console.error("Failed to call Resend API:", e);
          }
        } else {
          console.log("[SIMULATION] No RESEND_API_KEY found; recovery email not sent.");
        }

        // Log the event for auditing
        const { error: logError } = await supabase.from("email_logs").insert({
          email,
          type: "password_reset",
          status,
          content: "Código de recuperação enviado",
          error: errorMsg
        });
        
        if (logError) console.error("Error logging to email_logs:", logError);
        else console.log("Successfully logged to email_logs");
      }

      return new Response(JSON.stringify({ message: "Se o email existir, um código foi enviado." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "verify") {
      if (!email || !code) throw new Error("Email e código são obrigatórios");

      const { data: reset, error: resetError } = await supabase
        .from("password_resets")
        .select("*")
        .eq("email", email)
        .eq("code", code)
        .eq("used", false)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (resetError) throw resetError;
      
      if (!reset) {
        // Increment attempts for this email
        await supabase.rpc('increment_reset_attempts', { p_email: email });
        throw new Error("Código inválido ou expirado.");
      }

      if (reset.attempts >= 5) {
        throw new Error("Muitas tentativas falhas. Solicite um novo código.");
      }

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "reset") {
      if (!email || !code || !password) throw new Error("Dados incompletos");

      // Verify code one last time
      const { data: reset, error: resetError } = await supabase
        .from("password_resets")
        .select("*")
        .eq("email", email)
        .eq("code", code)
        .eq("used", false)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (resetError || !reset) {
        await supabase.rpc('increment_reset_attempts', { p_email: email });
        throw new Error("Sessão de recuperação inválida.");
      }
      if ((reset.attempts ?? 0) >= 5) throw new Error("Muitas tentativas falhas. Solicite um novo código.");
      if (typeof password !== "string" || password.length < 8 || password.length > 128) throw new Error("A senha deve ter entre 8 e 128 caracteres.");

      // Find user
      const { data: userData, error: listError } = await supabase.auth.admin.listUsers();
      const user = userData?.users.find(u => u.email === email);
      if (!user) throw new Error("Usuário não encontrado.");

      // Update password
      const { error: updateError } = await supabase.auth.admin.updateUserById(
        user.id,
        { password: password }
      );

      if (updateError) throw updateError;

      // Mark code as used
      await supabase
        .from("password_resets")
        .update({ used: true })
        .eq("id", reset.id);

      return new Response(JSON.stringify({ success: true, message: "Senha alterada com sucesso!" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    throw new Error("Ação inválida");
  } catch (error: any) {
    console.error(error);
    return new Response(JSON.stringify({ error: error.message || "Unknown error" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});