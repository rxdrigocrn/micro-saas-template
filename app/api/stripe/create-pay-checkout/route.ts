import stripe from '@/app/lib/stripe';
import { type NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    // 1. Validação dos dados de entrada
    const { testeId, userEmail } = await req.json();
    
    if (!testeId || typeof testeId !== 'string') {
      return NextResponse.json(
        { error: 'Invalid testeId' },
        { status: 400 }
      );
    }

    // 2. Verificar preço do produto
    const price = process.env.STRIPE_PRODUCT_PRICE_ID;
    if (!price) {
      return NextResponse.json(
        { error: 'Product price not configured' },
        { status: 500 }
      );
    }

    // 3. Criar sessão de checkout
    const stripeSession = await stripe.checkout.sessions.create({
      line_items: [{
        price,
        quantity: 1
      }],
      mode: 'payment',
      payment_method_types: ['card', 'boleto'],
      success_url: `${req.headers.get('origin')}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${req.headers.get('origin')}/canceled`,
      ...(userEmail && { customer_email: userEmail }),
      metadata: {
        testeId,
      },
    });

    if (!stripeSession.url) {
      throw new Error('Failed to create checkout session');
    }

    return NextResponse.json({ 
      sessionId: stripeSession.id,
      url: stripeSession.url 
    }, { 
      status: 200 
    });

  } catch (error) {
    console.error('Payment checkout error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}