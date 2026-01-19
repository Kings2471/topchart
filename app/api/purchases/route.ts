import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, amount, phone, networkId, networkName, planName, planSize, planPrice } = body;

    if (!userId || !amount || !phone || !networkId || !planName || !planSize) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Check user balance
    const userResult = await sql`
      SELECT wallet_balance FROM users WHERE id = ${userId}
    `;

    if (userResult.length === 0) {
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 404 }
      );
    }

    const userBalance = Number(userResult[0].wallet_balance);
    if (planPrice > userBalance) {
      return NextResponse.json(
        { success: false, error: "Insufficient wallet balance" },
        { status: 400 }
      );
    }

    // Create transaction
    const reference = `DATA_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    await sql`
      INSERT INTO transactions (
        id, user_id, type, amount, status, description, reference,
        network, phone_number, data_plan, payment_method, created_at
      ) VALUES (
        gen_random_uuid(), ${userId}, 'data', ${planPrice}, 'success', 
        'Data bundle purchase: ${planName} ${planSize}', ${reference},
        ${networkId}, ${phone}, '${planName} ${planSize}', 'wallet', NOW()
      )
    `;

    // Update user wallet balance
    await sql`
      UPDATE users 
      SET wallet_balance = wallet_balance - ${planPrice}
      WHERE id = ${userId}
    `;

    return NextResponse.json(
      { 
        success: true, 
        message: "Data bundle purchased successfully",
        transaction: {
          reference,
          amount: planPrice,
          planName: `${planName} ${planSize}`,
          network: networkName
        }
      }
    );
  } catch (error) {
    console.error("Purchase data error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
