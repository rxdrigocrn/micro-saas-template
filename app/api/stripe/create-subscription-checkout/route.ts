import { auth } from '@/app/lib/auth';
import stripe from '@/app/lib/stripe';
import { getOrCreateCustomer } from '@/app/server/stripe/get-or-create-customer';
import { type NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    // 1. Validação dos dados de entrada
    const { testeId } = await req.json();
    if (!testeId || typeof testeId !== 'string') {
      return NextResponse.json(
        { error: 'Invalid testeId' },
        { status: 400 }
      );
    }

    // 2. Verificar preço da assinatura
    const price = process.env.STRIPE_SUBSCRIPTION_PRICE_ID;
    if (!price) {
      return NextResponse.json(
        { error: 'Subscription price not configured' },
        { status: 500 }
      );
    }

    // 3. Autenticação do usuário
    const session = await auth();
    if (!session?.user?.id || !session?.user?.email) {
      return NextResponse.json(
        { error: 'Unauthorized - please sign in' },
        { status: 401 }
      );
    }

    // 4. Obter ou criar cliente no Stripe
    const customerId = await getOrCreateCustomer(
      session.user.id,
      session.user.email
    );

    // 5. Criar sessão de checkout
    const stripeSession = await stripe.checkout.sessions.create({
      line_items: [{ 
        price,
        quantity: 1 
      }],
      mode: 'subscription',
      payment_method_types: ['card'],
      success_url: `${req.headers.get('origin')}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${req.headers.get('origin')}/canceled`,
      metadata: {
        testeId,
        userId: session.user.id,
      },
      customer: customerId,
    });

    if (!stripeSession.url) {
      throw new Error('Failed to create checkout session');
    }

    return NextResponse.json({ 
      id: stripeSession.id,
      url: stripeSession.url 
    }, { 
      status: 200 
    });

  } catch (error) {
    console.error('Subscription checkout error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}