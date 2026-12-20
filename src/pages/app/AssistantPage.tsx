import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bot, Crown, Lock, Plus, Send, Sparkles } from 'lucide-react';
import { Badge, Button, Card, Input } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface Message {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  mode?: 'live_llm' | 'demo';
}

export const AssistantPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const lang = (i18n.language || 'fr').slice(0, 2);
  const [messages, setMessages] = useState<Message[]>([]);
  const [llmConfigured, setLlmConfigured] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const conversationEndRef = useRef<HTMLDivElement | null>(null);
  const copy=lang==='ar'?{newChat:'محادثة جديدة',intro:'اطرح سؤالاً عن الطعام أو اختر مثالاً',placeholder:'اكتب سؤالك',prompts:['ما المنتجات التي تنتهي صلاحيتها قريباً؟','اقترح جدول وجبات للأسبوع بـ 200 درهم','قارن أسعار الحليب','راجع ميزانيتي']}:lang==='en'?{newChat:'New conversation',intro:'Ask a food question or choose an example',placeholder:'Write your question',prompts:['Which products expire soon?','Suggest a weekly meal plan for 200 MAD','Compare milk prices','Review my budget']}: {newChat:'Nouvelle conversation',intro:'Posez une question ou choisissez un exemple',placeholder:'Écrivez votre question',prompts:['Quels produits expirent bientôt ?','Propose un menu de la semaine avec 200 DH','Compare les prix du lait','Fais le bilan de mon budget']};

  useEffect(() => {
    if (user?.subscriptionPlan !== 'premium') return;
    apiFetch<{ messages: Message[]; llmConfigured: boolean }>('/ai/messages')
      .then((res) => {
        setMessages(res.messages);
        setLlmConfigured(res.llmConfigured);
      })
      .catch(() => {});
  }, [user?.subscriptionPlan]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return;
    const userMsg: Message = { role: 'user', content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    try {
      const res = await apiFetch<{ reply: string; mode: 'live_llm' | 'demo' }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message: text, language: lang }),
      });
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply, mode: res.mode }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `${lang==='ar'?'تعذر الاتصال':lang==='en'?'Connection failed':'Connexion impossible'} : ${(err as Error).message}`,
          mode: 'demo',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Always keep the newest message in view (after send, after reply, and after loading history).
  useEffect(() => {
    conversationEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  const quickPrompts = copy.prompts;

  if (user?.subscriptionPlan !== 'premium') {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Card className="max-w-lg w-full p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#E8F3EA] dark:bg-[#1E3B2B] text-[#174D36] dark:text-[#8DBF91] flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#174D36] dark:text-white">
            {lang === 'ar' ? 'المساعد الذكي متاح في بريميوم' : lang === 'en' ? 'AI Assistant is a Premium feature' : 'Assistant IA réservé à Premium'}
          </h1>
          <p className="text-sm text-[#78847C] leading-relaxed">
            {lang === 'ar'
              ? 'باقتك المجانية تتضمن الوصفات والتخطيط البسيط والميزانية والمخزون وقائمة التسوق. المساعد الذكي المتصل بكل بيانات التطبيق مضمن في بريميوم (19 درهم/شهر).'
              : lang === 'en'
              ? 'Your Free plan includes recipes, simple planning, budget, pantry and shopping list. The AI assistant connected to the whole app is part of Premium (19 MAD/month).'
              : 'Votre formule Gratuite inclut les recettes, le planning simple, le budget, l’inventaire et la liste de courses. L’assistant IA connecté à toute l’application est une fonction Premium (19 DH/mois).'}
          </p>
          <Link to="/app/profile" className="inline-block">
            <Button size="lg" className="gap-2"><Crown className="w-4 h-4" /> {t('landing.ctaPremium')}</Button>
          </Link>
          <p className="text-xs text-[#78847C]">{t('auth.demoPaymentNote')}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 h-[calc(100dvh-11.5rem)] md:h-[calc(100dvh-7.5rem)] flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#174D36] text-white flex items-center justify-center">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-[#174D36] dark:text-white flex items-center gap-2">
              Foodly Assistant
              {user?.subscriptionPlan === 'premium' && (
                <Badge tone="warning"><Crown className="w-3 h-3" /> Premium</Badge>
              )}
            </h1>
            <p className="text-xs text-[#78847C]">
              {user?.subscriptionPlan === 'premium'
                ? 'Accès complet à toutes vos données (budget, stock, planning, courses & promos)'
                : 'Mode Standard — Passez à Premium pour l’intelligence complète multi-modules'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" disabled={loading} onClick={async()=>{
          try {await apiFetch('/ai/conversations',{method:'POST'});setMessages([]);}
          catch(e){setMessages(p=>[...p,{role:'assistant',content:(e as Error).message}]);}
        }}><Plus size={16}/>{copy.newChat}</Button>
        <Badge tone={llmConfigured ? 'green' : 'warning'}>
          <Sparkles className="w-3 h-3" />
          {llmConfigured ? 'IA Connectée (Live LLM)' : `${t('common.demoMode')} (Moteur Contextuel)`}
        </Badge>
        </div>
      </div>

      <Card className="flex-1 p-4 overflow-y-auto space-y-3">
        {messages.length === 0 && (
          <div className="py-8 text-center space-y-4">
            <p className="text-sm text-[#78847C]">{copy.intro}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {quickPrompts.map((q) => (
                <button
                  key={q}
                  onClick={() => sendMessage(q)}
                  className="px-3 py-2 rounded-xl bg-[#E8F3EA] dark:bg-[#1E3B2B] text-xs font-semibold text-[#174D36] dark:text-[#DCE8E0] hover:opacity-85 cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, idx) => (
          <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm whitespace-pre-line ${
                m.role === 'user'
                  ? 'bg-[#174D36] text-white'
                  : 'bg-[#E8F3EA] dark:bg-[#1E3B2B] text-[#202B24] dark:text-[#EEF4F0]'
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {loading && <p className="text-xs text-[#78847C] italic">Foodly Assistant analyse vos données...</p>}
        <div ref={conversationEndRef} aria-hidden="true" />
      </Card>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="flex gap-2"
      >
        <Input placeholder={copy.placeholder} value={input} onChange={(e) => setInput(e.target.value)} />
        <Button type="submit" disabled={loading}><Send className="w-4 h-4" /></Button>
      </form>
    </div>
  );
};
