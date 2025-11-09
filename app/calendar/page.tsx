'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';

type Profile = {
  id: string;
  full_name: string;
  host_date: string;        // 'YYYY-MM-DD'
  avatar_url: string | null;
};

export default function CalendarPage() {
  const router = useRouter();
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Ladda user + profiler
  useEffect(() => {
    const load = async () => {
      const { data: userData, error: userError } = await supabase.auth.getUser();

      if (userError || !userData?.user) {
        router.push('/');
        return;
      }

      setCurrentUserId(userData.user.id);

      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, full_name, host_date, avatar_url')
        .order('host_date', { ascending: true });

      if (profilesError) {
        console.error('load profiles error', profilesError);
        setError('Kunde inte ladda värdar.');
      } else {
        setProfiles((profilesData ?? []) as Profile[]);
      }

      setLoading(false);
    };

    load();
  }, [router]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  // Kalender-data (nuvarande månad)
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth(); // 0–11

  const monthNames = [
    'januari',
    'februari',
    'mars',
    'april',
    'maj',
    'juni',
    'juli',
    'augusti',
    'september',
    'oktober',
    'november',
    'december',
  ];

  const monthName = monthNames[month];
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  // Grupp av värdar per datum
  const hostsByDate: Record<string, Profile[]> = {};
  profiles.forEach((p) => {
    if (!p.host_date) return;
    if (!hostsByDate[p.host_date]) hostsByDate[p.host_date] = [];
    hostsByDate[p.host_date].push(p);
  });

  // Kommande middagar (lista)
  const upcoming = profiles
    .slice()
    .sort((a, b) => a.host_date.localeCompare(b.host_date));

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: 16,
        fontFamily: 'system-ui, sans-serif',
        gap: 16,
        background: '#f5f5f7',
      }}
    >
      <h1 style={{ fontSize: 26, marginBottom: 4 }}>📅 Kalender</h1>

      {/* NAVBAR */}
      <header
        style={{
          width: '100%',
          maxWidth: 900,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'white',
          borderRadius: 999,
          padding: '8px 16px',
          boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
        }}
      >
        <button
          type="button"
          onClick={() => router.push('/')}
          style={{
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            fontSize: 14,
          }}
        >
          ← Hem
        </button>
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          style={{
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            fontSize: 20,
            lineHeight: 1,
          }}
          aria-label="Öppna meny"
        >
          ☰
        </button>
      </header>

      {menuOpen && (
        <nav
          style={{
            width: '100%',
            maxWidth: 900,
            background: 'white',
            borderRadius: 16,
            padding: 12,
            marginTop: 8,
            boxShadow: '0 10px 30px rgba(0,0,0,0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <a
            href="/"
            onClick={() => setMenuOpen(false)}
            style={{
              textDecoration: 'none',
              fontSize: 14,
              padding: '8px 10px',
              borderRadius: 999,
              border: '1px solid #eee',
            }}
          >
            🏠 Hem
          </a>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              handleLogout();
            }}
            style={{
              marginTop: 4,
              padding: '8px 10px',
              borderRadius: 999,
              border: 'none',
              background: 'linear-gradient(135deg, #ff9a9e, #fecfef)',
              cursor: 'pointer',
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            🚪 Logga ut
          </button>
        </nav>
      )}

      {/* KALENDERKORT */}
      <section
        style={{
          borderRadius: 16,
          padding: 16,
          width: '100%',
          maxWidth: 900,
          background: 'white',
          boxShadow: '0 10px 30px rgba(0,0,0,0.05)',
        }}
      >
        <h2 style={{ marginTop: 0, marginBottom: 4 }}>
          {monthName} {year}
        </h2>
        <p style={{ marginTop: 0, fontSize: 13, color: '#555' }}>
          Markerade dagar visar när någon bjuder på middag.
        </p>

        {loading && <p>Laddar kalender…</p>}
        {error && <p style={{ color: 'red' }}>{error}</p>}

        {!loading && !error && (
          <>
            {/* Veckodagar */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, 1fr)',
                gap: 4,
                marginTop: 8,
                marginBottom: 4,
                fontSize: 11,
                color: '#666',
                textAlign: 'center',
              }}
            >
              <div>Mån</div>
              <div>Tis</div>
              <div>Ons</div>
              <div>Tor</div>
              <div>Fre</div>
              <div>Lör</div>
              <div>Sön</div>
            </div>

            {/* Enkel månadsgrid (utan exakt veckodags-offset, men funkar fint mobilt) */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, 1fr)',
                gap: 4,
              }}
            >
              {days.map((day) => {
                const dateStr = `${year}-${String(month + 1).padStart(
                  2,
                  '0'
                )}-${String(day).padStart(2, '0')}`;
                const hosts = hostsByDate[dateStr];

                const hasHosts = hosts && hosts.length > 0;

                return (
                  <div
                    key={day}
                    style={{
                      borderRadius: 10,
                      padding: 4,
                      minHeight: 52,
                      border: hasHosts ? '1px solid #ffc36b' : '1px solid #eee',
                      background: hasHosts ? '#fff7e6' : 'white',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                    }}
                  >
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        marginBottom: 2,
                      }}
                    >
                      {day}
                    </div>
                    {hasHosts && (
                      <div style={{ fontSize: 10, lineHeight: 1.2 }}>
                        {hosts!.slice(0, 2).map((h) => (
                          <div key={h.id}>{h.full_name}</div>
                        ))}
                        {hosts!.length > 2 && (
                          <div>+{hosts!.length - 2} fler</div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* KOMMANDE MIDDAGAR */}
      <section
        style={{
          borderRadius: 16,
          padding: 16,
          width: '100%',
          maxWidth: 900,
          background: 'white',
          boxShadow: '0 10px 30px rgba(0,0,0,0.05)',
          marginBottom: 16,
        }}
      >
        <h2 style={{ marginTop: 0, marginBottom: 8 }}>Kommande middagar</h2>
        {upcoming.length === 0 ? (
          <p style={{ fontSize: 13, color: '#555' }}>
            Inga värdar inlagda ännu.
          </p>
        ) : (
          <ul
            style={{
              listStyle: 'none',
              padding: 0,
              margin: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            {upcoming.map((p) => (
              <li
                key={p.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: 8,
                  borderRadius: 10,
                  border: '1px solid #f0f0f0',
                  background: '#fcfcfc',
                }}
              >
                {p.avatar_url ? (
                  <img
                    src={p.avatar_url}
                    alt={p.full_name}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                      objectFit: 'cover',
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                      background: '#ddd',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 14,
                      fontWeight: 600,
                      color: '#555',
                    }}
                  >
                    {p.full_name?.charAt(0).toUpperCase()}
                  </div>
                )}
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>
                    {p.full_name}
                  </div>
                  <div style={{ fontSize: 12, color: '#555' }}>
                    🗓 {p.host_date}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
