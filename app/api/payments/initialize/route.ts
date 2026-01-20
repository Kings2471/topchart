import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { sql } from "@/lib/db";
import {
  initializePaystackTransaction,
  generatePaystackReference,
} from "@/lib/paystack";

export async function POST(request: NextRequest) {
  try {
    // Get the session token from cookies
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get("session_token")?.value;

    if (!sessionToken) {
      return NextResponse.json(
        { success: false, error: "Unauthorized - Please log in" },
        { status: 401 }
      );
    }

    // Verify session and get user
    const sessions = await sql`
      SELECT s.user_id, u.email, u.first_name, u.last_name
      FROM auth_sessions s
      JOIN users u ON s.user_id = u.id
      WHERE s.token = ${sessionToken}
        AND s.expires_at > NOW()
    `;

    if (sessions.length === 0) {
      return NextResponse.json(
        { success: false, error: "Session expired - Please log in again" },
        { status: 401 }
      );
    }

    const user = sessions[0];
    
    let body;
    try {
      body = await request.json();
    } catch (error) {
      return NextResponse.json(
        { success: false, error: "Invalid request body" },
        { status: 400 }
      );
    }
    
    const { amount } = body;

    // Validate amount
    if (!amount || typeof amount !== "number" || amount < 1) {
      return NextResponse.json(
        { success: false, error: "Invalid amount - minimum is GH₵1" },
        { status: 400 }
      );
    }

    if (amount > 10000) {
      return NextResponse.json(
        { success: false, error: "Maximum amount is GH₵10,000" },
        { status: 400 }
      );
    }

    // Calculate surcharge based on amount:
    // - < GH₵10   => GH₵0.20
    // - GH₵10–30  => GH₵0.50
    // - > GH₵30   => GH₵1.00
    let surcharge = 0;
    if (amount < 10) {
      surcharge = 0.2;
    } else if (amount >= 10 && amount <= 30) {
      surcharge = 0.5;
    } else if (amount > 30) {
      surcharge = 1.0;
    }
    const chargeAmount = amount + surcharge;

    // Generate unique reference
    const reference = generatePaystackReference();

    // Convert to pesewas (Paystack uses smallest currency unit)
    const amountInPesewas = Math.round(chargeAmount * 100);

    // Get the callback URL
    const baseUrl = request.headers.get("origin") || process.env.NEXT_PUBLIC_APP_URL || "";
    const callbackUrl = `${baseUrl}/dashboard?payment=callback&reference=${reference}`;

    // Ensure wallet exists (transactions.walletId has FK to wallets.id)
    const userIdText = String(user.user_id);
    let walletId: string;
    const existingWallet = await sql`
      SELECT id FROM wallets WHERE "userId" = ${userIdText} LIMIT 1
    `;
    if (existingWallet.length > 0) {
      walletId = existingWallet[0].id as string;
    } else {
      walletId = `WALLET_${generatePaystackReference()}`;
      await sql`
        INSERT INTO wallets (
          id,
          "userId",
          currency,
          status,
          "availableBalance",
          "pendingBalance",
          "createdAt",
          "updatedAt"
        ) VALUES (
          ${walletId},
          ${userIdText},
          'GHS',
          'ACTIVE',
          0,
          0,
          NOW(),
          NOW()
        )
      `;
    }

    // Create pending transaction in database (uses existing transactions schema)
    const txId = generatePaystackReference(); // reuse reference-style generator for a unique text id
    const nowIso = new Date().toISOString();
    await sql`
      INSERT INTO transactions (
        id,
        type,
        status,
        amount,
        currency,
        "walletId",
        "userId",
        reference,
        source,
        metadata,
        "createdAt",
        "updatedAt"
      ) VALUES (
        ${txId},
        'DEPOSIT',
        'PENDING',
        ${amount},
        'GHS',
        ${walletId},
        ${userIdText},
        ${reference},
        'PAYSTACK',
        ${JSON.stringify({
          payment_method: "paystack",
          initiated_at: nowIso,
          base_amount: amount,
          surcharge,
          charge_amount: chargeAmount,
        })}::jsonb,
        ${nowIso},
        ${nowIso}
      )
    `;

    // Initialize Paystack transaction
    const result = await initializePaystackTransaction(
      user.email,
      amountInPesewas,
      reference,
      {
        user_id: user.user_id,
        user_name: `${user.first_name} ${user.last_name}`,
        transaction_type: "wallet_funding",
      },
      callbackUrl
    );

    if (!result.success) {
      // Update transaction status to failed
      await sql`
        UPDATE transactions
        SET status = 'FAILED',
            "updatedAt" = NOW(),
            metadata = COALESCE(metadata, '{}'::jsonb) || ${JSON.stringify({
              error: result.error,
            })}::jsonb
        WHERE reference = ${reference}
      `;

      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    // Update transaction with Paystack access code
    await sql`
      UPDATE transactions
      SET "updatedAt" = NOW(),
          metadata = COALESCE(metadata, '{}'::jsonb) || ${JSON.stringify({
        paystack_access_code: result.data?.access_code,
      })}::jsonb
      WHERE reference = ${reference}
    `;

    return NextResponse.json({
      success: true,
      data: {
        authorization_url: result.data?.authorization_url,
        access_code: result.data?.access_code,
        reference: result.data?.reference,
      },
    });
  } catch (error) {
    console.error("Payment initialization error:", error);
    const errorMessage = error instanceof Error ? error.message : "Failed to initialize payment";
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    );
  }
}
