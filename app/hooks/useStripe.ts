import { type Stripe, loadStripe } from '@stripe/stripe-js';
import { useEffect, useState } from 'react';

export function useStripe() {
  const [stripe, setStripe] = useState<Stripe | null>(null);

  useEffect(() => {
    async function loadStripeAsync() {
      if (!process.env.NEXT_PUBLIC_STRIPE_PUB_KEY) {
        throw new Error(
          'NEXT_PUBLIC_STRIPE_PUB_KEY is not defined in the environment variables'
        );
      }

      const stripeInstance = await loadStripe(
        process.env.NEXT_PUBLIC_STRIPE_PUB_KEY
      );
      setStripe(stripeInstance);
    }

    loadStripeAsync();
  }, []);

  async function createPaymentStripeCheckout(checkoutData: { testeId: string }) {
    if (!stripe) return;

    try {
      const response = await fetch('/api/stripe/create-pay-checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(checkoutData),
      });

      // Verifica se a resposta foi bem-sucedida
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      // Verifica se há conteúdo antes de tentar parsear JSON
      const text = await response.text();
      const data = text ? JSON.parse(text) : {};

      if (!data.sessionId) {
        throw new Error('Missing sessionId in response');
      }

      await stripe.redirectToCheckout({ sessionId: data.sessionId });
    } catch (error) {
      console.error('Error in createPaymentStripeCheckout:', error);
      // Adicione aqui qualquer tratamento de erro para o usuário (ex: toast notification)
    }
  }

  async function createSubscriptionStripeCheckout(checkoutData: { testeId: string }) {
    if (!stripe) return;

    try {
      const response = await fetch('/api/stripe/create-subscription-checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(checkoutData),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const text = await response.text();
      const data = text ? JSON.parse(text) : {};

      if (!data.id) {
        throw new Error('Missing session id in response');
      }

      await stripe.redirectToCheckout({ sessionId: data.id });
    } catch (error) {
      console.error('Error in createSubscriptionStripeCheckout:', error);
    }
  }

  async function handleCreateStripePortal() {
    try {
      const response = await fetch('/api/stripe/create-portal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });
  
      const result = await response.json();
  
      if (!response.ok || !result.url) {
        throw new Error(result.error || 'Failed to access billing portal');
      }
  
      window.location.href = result.url;
    } catch (error) {
      console.error('Portal error:', error);
      alert(error instanceof Error ? error.message : 'Billing system unavailable');
      // Ou use seu sistema de notificação (toast, etc)
    }
  }

  return {
    createPaymentStripeCheckout,
    createSubscriptionStripeCheckout,
    handleCreateStripePortal,
  };
}