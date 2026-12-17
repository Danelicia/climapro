import { NextResponse } from 'next/server';
import {
  LOCAL_USER_ID,
  LocalDatabaseState,
  readLocalDb,
  writeLocalDb,
} from '@/lib/local-store-server';

export async function GET() {
  const db = await readLocalDb();
  return NextResponse.json(db);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const db = await readLocalDb();
    const action = body?.action as string;

    switch (action) {
      case 'login': {
        db.authenticated = true;
        db.userEmail = body.email || 'tecnico@climafrio.com.br';
        await writeLocalDb(db);
        return NextResponse.json(db);
      }

      case 'logout': {
        db.authenticated = false;
        await writeLocalDb(db);
        return NextResponse.json(db);
      }

      case 'upsert_profile': {
        db.authenticated = true;
        db.profile = {
          id: LOCAL_USER_ID,
          company_name: body.profile.company_name ?? '',
          phone: body.profile.phone ?? '',
          pix_key: body.profile.pix_key ?? '',
          pix_key_type: body.profile.pix_key_type ?? 'celular',
          city: body.profile.city || 'São Paulo',
          logo_url: body.profile.logo_url ?? db.profile?.logo_url ?? null,
          warranty_days: Number(body.profile.warranty_days ?? 90),
        };
        await writeLocalDb(db);
        return NextResponse.json(db);
      }

      case 'replace_services': {
        const items = Array.isArray(body.services) ? body.services : [];
        db.services = items.map((item: { id?: string; name: string; price: number; active?: boolean }) => ({
          id: item.id || crypto.randomUUID(),
          user_id: LOCAL_USER_ID,
          name: item.name,
          price: Number(item.price) || 0,
          active: item.active ?? true,
        }));
        await writeLocalDb(db);
        return NextResponse.json(db);
      }

      case 'add_service': {
        db.services.push({
          id: crypto.randomUUID(),
          user_id: LOCAL_USER_ID,
          name: body.name,
          price: Number(body.price) || 0,
          active: true,
        });
        await writeLocalDb(db);
        return NextResponse.json(db);
      }

      case 'toggle_service': {
        db.services = db.services.map((s) =>
          s.id === body.id ? { ...s, active: Boolean(body.active) } : s
        );
        await writeLocalDb(db);
        return NextResponse.json(db);
      }

      case 'delete_service': {
        db.services = db.services.filter((s) => s.id !== body.id);
        await writeLocalDb(db);
        return NextResponse.json(db);
      }

      case 'create_client': {
        const newClient = {
          id: crypto.randomUUID(),
          user_id: LOCAL_USER_ID,
          name: body.client.name,
          whatsapp: body.client.whatsapp,
          address: body.client.address ?? '',
          equipment_info: body.client.equipment_info ?? '',
          created_at: new Date().toISOString(),
        };
        db.clients.unshift(newClient);
        await writeLocalDb(db);
        return NextResponse.json({ db, client: newClient });
      }

      case 'create_order': {
        const newOrder = {
          id: crypto.randomUUID(),
          user_id: LOCAL_USER_ID,
          client_id: body.order.client_id,
          public_slug: body.order.public_slug,
          status: body.order.status ?? 'orcamento',
          payment_status: body.order.payment_status ?? 'pendente',
          items: body.order.items ?? [],
          total_amount: Number(body.order.total_amount) || 0,
          notes: body.order.notes ?? '',
          warranty_until: body.order.warranty_until ?? null,
          next_cleaning_date: body.order.next_cleaning_date ?? null,
          created_at: body.order.created_at ?? new Date().toISOString(),
          completed_at: body.order.completed_at ?? null,
        };
        db.orders.unshift(newOrder);
        await writeLocalDb(db);
        return NextResponse.json({ db, order: newOrder });
      }

      case 'update_order': {
        db.orders = db.orders.map((o) =>
          o.id === body.id ? { ...o, ...body.patch } : o
        );
        await writeLocalDb(db);
        const updated = db.orders.find((o) => o.id === body.id) ?? null;
        return NextResponse.json({ db, order: updated });
      }

      case 'replace_all': {
        const nextState = body.state as LocalDatabaseState;
        await writeLocalDb(nextState);
        return NextResponse.json(nextState);
      }

      default:
        return NextResponse.json({ error: 'Ação inválida' }, { status: 400 });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro interno';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
