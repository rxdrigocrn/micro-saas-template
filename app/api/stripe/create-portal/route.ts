import { auth } from '@/app/lib/auth';
import { db } from '@/app/lib/firebase';
import stripe from '@/app/lib/stripe';
import { type NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  // Configura CORS para desenvolvimento (ajuste para produção)
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  try {
    // 1. Verifica autenticação
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) {
      return NextResponse.json(
        { error: 'Unauthorized - User ID missing' },
        { status: 401, headers }
      );
    }

    // 2. Busca usuário no Firestore
    const userRef = db.collection('users').doc(userId);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      return NextResponse.json(
        { error: 'User not found in database' },
        { status: 404, headers }
      );
    }

    // 3. Valida customerId do Stripe
    const customerId = userDoc.data()?.stripeCustomerId;
    
    if (!customerId || typeof customerId !== 'string') {
      return NextResponse.json(
        { 
          error: 'Stripe customer not configured',
          details: 'Missing or invalid stripeCustomerId' 
        },
        { status: 400, headers }
      );
    }

    // 4. Cria sessão do portal
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${req.headers.get('origin')}/account`, // URL mais específica
    });

    if (!portalSession.url) {
      throw new Error('Failed to generate portal URL');
    }

    // 5. Retorna resposta formatada
    return NextResponse.json(
      { 
        success: true,
        url: portalSession.url 
      },
      { status: 200, headers }
    );

  } catch (error) {
    console.error('Portal generation error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to create billing portal',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500, headers }
    );
  }
}