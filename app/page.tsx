'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';

type Profile = {
  id: string; // samma som auth user id
  username: string;
  full_name: string;
  host_date: string; // 'YYYY-MM-DD'
  avatar_url: string | null;
};

type AuthMode = 'login' | 'signup';

type MyRating = {
  starter_score: number;
  main_score: number;
  dessert_score: number;
};

export default function HomePage() {
  // Auth state
  const [authMode, setAuthMode] = useState<AuthMode>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [hostDate, setHostDate] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);

  // Current user + profiles
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [profilesLoading, setProfilesLoading] = useState(true);
  const [profilesError, setProfilesError] = useState<string | null>(null);

  // Rating (för att ge betyg)
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [starterScore, setStarterScore] = useState(5); // förrätt
  const [mainScore, setMainScore] = useState(5); // varmrätt
  const [dessertScore, setDessertScore] = useState(5); // efterrätt
  const [ratingSaving, setRatingSaving] = useState(false);
  const [ratingMessage, setRatingMessage] = useState<string | null>(null);
  const [ratingError, setRatingError] = useState<string | null>(null);

  // Din egen totalscore som värd
  const [myTotalScore, setMyTotalScore] = useState<number | null>(null);
  const [myVoteCount, setMyVoteCount] = useState<number>(0);

  // Dina betyg som röstare (per värd)
  const [myRatings, setMyRatings] = useState<Record<string, MyRating>>({});

  // Mobilmeny
  const [menuOpen, setMenuOpen] = useState(false);

  // 1) Kolla om någon redan är inloggad
  useEffect(() => {
    const loadUser = async () => {
      const { data, error } = await supabase.auth.getUser();

      if (error) {
        if (
          error.name === 'AuthSessionMissingError' ||
          error.message.includes('Auth session missing')
        ) {
          setCurrentUserId(null);
          return;
        }

        if (error.message.includes('User from sub claim in JWT does not exist')) {
          await supabase.auth.signOut();
          setCurrentUserId(null);
          return;
        }

        console.error('getUser error', error);
        setCurrentUserId(null);
        return;
      }

      if (data?.user) {
        setCurrentUserId(data.user.id);
      } else {
        setCurrentUserId(null);
      }
    };

    loadUser();
  }, []);

  // 2) Ladda profiler när vi vet om någon är inloggad
  useEffect(() => {
    if (!currentUserId) {
      setProfiles([]);
      setProfilesLoading(false);
      return;
    }

    const loadProfiles = async () => {
      setProfilesLoading(true);
      setProfilesError(null);

      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, full_name, host_date, avatar_url')
        .order('host_date', { ascending: true });

      if (error) {
        console.error('loadProfiles error', error);
        setProfilesError(error.message);
      } else {
        setProfiles((data ?? []) as Profile[]);
      }

      setProfilesLoading(false);
    };

    loadProfiles();
  }, [currentUserId]);

  // 3) Hämta din egen totalscore som värd (alla som röstat på DIG)
  useEffect(() => {
    if (!currentUserId) {
      setMyTotalScore(null);
      setMyVoteCount(0);
      return;
    }

    const loadMyScore = async () => {
      const { data, error } = await supabase
        .from('ratings')
        .select('starter_score, main_score, dessert_score')
        .eq('host_id', currentUserId);

      if (error) {
        console.error('loadMyScore error', error);
        setMyTotalScore(null);
        setMyVoteCount(0);
        return;
      }

      if (!data || data.length === 0) {
        setMyTotalScore(0);
        setMyVoteCount(0);
        return;
      }

      let total = 0;
      (data as any[]).forEach((row) => {
        total +=
          (row.starter_score ?? 0) +
          (row.main_score ?? 0) +
          (row.dessert_score ?? 0);
      });

      setMyTotalScore(total);
      setMyVoteCount(data.length);
    };

    loadMyScore();
  }, [currentUserId]);

  // 4) Hämta alla betyg du själv gett (som röstare) – för att visa "du har röstat"
  useEffect(() => {
    if (!currentUserId) {
      setMyRatings({});
      return;
    }

    const loadMyRatings = async () => {
      const { data, error } = await supabase
        .from('ratings')
        .select('host_id, starter_score, main_score, dessert_score')
        .eq('rater_id', currentUserId);

      if (error) {
        console.error('loadMyRatings error', error);
        setMyRatings({});
        return;
      }

      const map: Record<string, MyRating> = {};
      (data ?? []).forEach((row: any) => {
        map[row.host_id] = {
          starter_score: row.starter_score,
          main_score: row.main_score,
          dessert_score: row.dessert_score,
        };
      });

      setMyRatings(map);
    };

    loadMyRatings();
  }, [currentUserId]);

  // Fil-input för profilbild
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setAvatarFile(file);
  };

  // 5) Registrera ny användare
  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);

    if (!email || !password || !fullName || !hostDate) {
      setAuthError('Fyll i alla fält.');
      return;
    }

    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
    });

    if (signUpError) {
      console.error('signUp error', signUpError);
      setAuthError(signUpError.message);
      return;
    }

    const user = signUpData.user;
    if (!user) {
      setAuthError('Något gick fel, ingen användare returnerades.');
      return;
    }

    const generatedUsername =
      email.split('@')[0] || `user_${user.id.slice(0, 8)}`;

    // Ladda upp bild om vald
    let avatarUrl: string | null = null;

    if (avatarFile) {
      try {
        const fileExt = avatarFile.name.split('.').pop();
        const filePath = `avatars/${user.id}-${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(filePath, avatarFile);

        if (uploadError) {
          console.error('avatar upload error', uploadError);
        } else {
          const { data: publicUrlData } = supabase.storage
            .from('avatars')
            .getPublicUrl(filePath);

          avatarUrl = publicUrlData?.publicUrl ?? null;
        }
      } catch (err) {
        console.error('unexpected avatar upload error', err);
      }
    }

    const { error: profileError } = await supabase.from('profiles').insert({
      id: user.id,
      username: generatedUsername,
      full_name: fullName,
      host_date: hostDate,
      avatar_url: avatarUrl,
    });

    if (profileError) {
      console.error('profile insert error', profileError);
      setAuthError(profileError.message);
      return;
    }

    setAuthInfo('Konto skapat! Du kan nu logga in med dina uppgifter.');
    setAuthError(null);
    setAuthMode('login');

    setPassword('');
    setFullName('');
    setHostDate('');
    setAvatarFile(null);
  };

  // 6) Logga in
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);

    if (!email || !password) {
      setAuthError('Fyll i mejl och lösenord.');
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      console.error('signIn error', error);
      setAuthError(error.message);
      return;
    }

    if (data.user) {
      setCurrentUserId(data.user.id);
    }
  };

  // 7) Logga ut
  const handleLogout = async () => {
    await supabase.auth.signOut();
    setCurrentUserId(null);
    setProfiles([]);
    setSelectedProfile(null);
    setAuthInfo(null);
    setAuthError(null);
    setRatingMessage(null);
    setRatingError(null);
    setMyTotalScore(null);
    setMyVoteCount(0);
    setMyRatings({});
    setMenuOpen(false);
  };

  // 8) Spara betyg (en gång per värd, men med möjlighet att ändra)
  const handleSaveRating = async (e: React.FormEvent) => {
    e.preventDefault();
    setRatingError(null);
    setRatingMessage(null);

    if (!currentUserId || !selectedProfile) return;

    if (selectedProfile.id === currentUserId) {
      setRatingError('Du kan inte betygsätta dig själv.');
      return;
    }

    if (
      starterScore < 1 ||
      starterScore > 10 ||
      mainScore < 1 ||
      mainScore > 10 ||
      dessertScore < 1 ||
      dessertScore > 10
    ) {
      setRatingError('Alla poäng måste vara mellan 1 och 10.');
      return;
    }

    const existing = myRatings[selectedProfile.id];

    // Om du försöker spara exakt samma poäng igen -> error
    if (
      existing &&
      existing.starter_score === starterScore &&
      existing.main_score === mainScore &&
      existing.dessert_score === dessertScore
    ) {
      setRatingError(
        'Du har redan gett exakt dessa poäng. Ändra poängen om du vill uppdatera ditt betyg.'
      );
      return;
    }

    setRatingSaving(true);

    let error: any = null;

    if (existing) {
      // Uppdatera befintligt betyg
      const { error: updateError } = await supabase
        .from('ratings')
        .update({
          starter_score: starterScore,
          main_score: mainScore,
          dessert_score: dessertScore,
        })
        .eq('host_id', selectedProfile.id)
        .eq('rater_id', currentUserId);

      error = updateError;
    } else {
      // Skapa nytt betyg (första gången du röstar på den här värden)
      const { error: insertError } = await supabase.from('ratings').insert({
        host_id: selectedProfile.id,
        rater_id: currentUserId,
        starter_score: starterScore,
        main_score: mainScore,
        dessert_score: dessertScore,
      });

      error = insertError;
    }

    setRatingSaving(false);

    if (error) {
      console.error('save rating error', error);
      setRatingError('Något gick fel när betyget skulle sparas.');
      return;
    }

    // Uppdatera lokala myRatings så korten visar "du har röstat"
    setMyRatings((prev) => ({
      ...prev,
      [selectedProfile.id]: {
        starter_score: starterScore,
        main_score: mainScore,
        dessert_score: dessertScore,
      },
    }));

    setRatingMessage(
      existing
        ? `Ditt betyg till ${selectedProfile.full_name} är uppdaterat!`
        : `Dina poäng till ${selectedProfile.full_name} är sparade!`
    );
  };

  const isLoggedIn = !!currentUserId;
  const ownProfile = profiles.find((p) => p.id === currentUserId) || null;

  // --- UI ---
  return (
    <main
  style={{
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: 24,
    fontFamily:
      '"Poppins", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    gap: 24,
  }}
>
      <h1
  style={{
    fontSize: 20,
    fontWeight: 700,
    background: 'linear-gradient(135deg, #f97316, #ec4899)',
    WebkitBackgroundClip: 'text',
    backgroundClip: 'text',
    color: 'transparent',
    letterSpacing: '0.04em',
    textAlign: 'center',
    marginBottom: 4,
  }}
>
  Halv åtta hos oss 🍽️
</h1>


      {/* AUTH-DEL (ej inloggad) */}
      {!isLoggedIn && (
        <section
          style={{
            borderRadius: 16,
            padding: 20,
            width: '100%',
            maxWidth: 420,
            background: 'white',
            boxShadow: '0 10px 30px rgba(0,0,0,0.05)',
          }}
        >
          <div
            style={{
              display: 'flex',
              gap: 8,
              marginBottom: 16,
              background: '#f0f0f3',
              padding: 4,
              borderRadius: 999,
            }}
          >
            <button
              type="button"
              onClick={() => {
                setAuthMode('signup');
                setAuthError(null);
                setAuthInfo(null);
              }}
              style={{
                flex: 1,
                padding: '8px 0',
                borderRadius: 999,
                border: 'none',
                cursor: 'pointer',
                fontWeight: 600,
                background:
                  authMode === 'signup'
                    ? 'linear-gradient(135deg, #ffb347, #ffcc33)'
                    : 'transparent',
                color: authMode === 'signup' ? '#333' : '#555',
                boxShadow:
                  authMode === 'signup'
                    ? '0 4px 10px rgba(0,0,0,0.15)'
                    : 'none',
                transition: 'all 0.2s ease',
              }}
            >
              Skapa konto
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError(null);
              }}
              style={{
                flex: 1,
                padding: '8px 0',
                borderRadius: 999,
                border: 'none',
                cursor: 'pointer',
                fontWeight: 600,
                background:
                  authMode === 'login'
                    ? 'linear-gradient(135deg, #6dd5ed, #2193b0)'
                    : 'transparent',
                color: authMode === 'login' ? 'white' : '#555',
                boxShadow:
                  authMode === 'login'
                    ? '0 4px 10px rgba(0,0,0,0.15)'
                    : 'none',
                transition: 'all 0.2s ease',
              }}
            >
              Logga in
            </button>
          </div>

          {authError && (
            <p style={{ color: 'red', marginBottom: 8 }}>{authError}</p>
          )}
          {authInfo && (
            <p
              style={{
                color: '#0b8b48',
                marginBottom: 8,
                background: '#e6f7ec',
                padding: '6px 10px',
                borderRadius: 8,
                fontSize: 13,
              }}
            >
              {authInfo}
            </p>
          )}

          {authMode === 'signup' ? (
            <form
              onSubmit={handleSignup}
              style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                Mejladress
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: '1px solid #ddd',
                  }}
                  placeholder="t.ex. bedros@example.com"
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                Lösenord
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: '1px solid #ddd',
                  }}
                  placeholder="Välj ett lösenord"
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                Namn
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: '1px solid #ddd',
                  }}
                  placeholder="Vad ska vi kalla dig?"
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                Datum då du bjuder
                <input
                  type="date"
                  value={hostDate}
                  onChange={(e) => setHostDate(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: '1px solid #ddd',
                  }}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                Profilbild (valfritt)
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    marginTop: 4,
                  }}
                >
                  <label
                    style={{
                      padding: '8px 14px',
                      borderRadius: 999,
                      border: '1px solid #ddd',
                      background: 'linear-gradient(135deg, #fdfbfb, #ebedee)',
                      cursor: 'pointer',
                      fontSize: 13,
                      fontWeight: 600,
                      boxShadow: '0 3px 8px rgba(0,0,0,0.08)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    📸 Välj bild
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarChange}
                      style={{ display: 'none' }}
                    />
                  </label>
                  <span
                    style={{
                      fontSize: 13,
                      color: '#555',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {avatarFile ? avatarFile.name : 'Ingen bild vald'}
                  </span>
                </div>
              </label>

              <button
                type="submit"
                style={{
                  marginTop: 8,
                  padding: '10px 16px',
                  borderRadius: 999,
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: 15,
                  background: 'linear-gradient(135deg, #ffafbd, #ffc3a0)',
                  color: '#333',
                  boxShadow: '0 6px 15px rgba(0,0,0,0.15)',
                  transform: 'translateY(0)',
                  transition: 'all 0.15s ease',
                }}
                onMouseDown={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.transform =
                    'translateY(1px)';
                  (e.currentTarget as HTMLButtonElement).style.boxShadow =
                    '0 3px 8px rgba(0,0,0,0.15)';
                }}
                onMouseUp={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.transform =
                    'translateY(0)';
                  (e.currentTarget as HTMLButtonElement).style.boxShadow =
                    '0 6px 15px rgba(0,0,0,0.15)';
                }}
              >
                Skapa konto & spara datum
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleLogin}
              style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                Mejladress
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: '1px solid #ddd',
                  }}
                  placeholder="Din mejladress"
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                Lösenord
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: '1px solid #ddd',
                  }}
                  placeholder="Ditt lösenord"
                />
              </label>
              <button
                type="submit"
                style={{
                  marginTop: 8,
                  padding: '10px 16px',
                  borderRadius: 999,
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: 15,
                  background: 'linear-gradient(135deg, #6dd5ed, #2193b0)',
                  color: 'white',
                  boxShadow: '0 6px 15px rgba(0,0,0,0.15)',
                  transform: 'translateY(0)',
                  transition: 'all 0.15s ease',
                }}
                onMouseDown={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.transform =
                    'translateY(1px)';
                  (e.currentTarget as HTMLButtonElement).style.boxShadow =
                    '0 3px 8px rgba(0,0,0,0.15)';
                }}
                onMouseUp={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.transform =
                    'translateY(0)';
                  (e.currentTarget as HTMLButtonElement).style.boxShadow =
                    '0 6px 15px rgba(0,0,0,0.15)';
                }}
              >
                Logga in
              </button>
            </form>
          )}
        </section>
      )}

      {/* INLOGGAD DEL */}
      {isLoggedIn && (
        <>
          {/* NAVBAR FÖR INLOGGAD */}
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
            <span style={{ fontWeight: 600, fontSize: 14 }}>🍽️ Meny</span>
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
              <a
                href="/calendar"
                onClick={() => setMenuOpen(false)}
                style={{
                  textDecoration: 'none',
                  fontSize: 14,
                  padding: '8px 10px',
                  borderRadius: 999,
                  border: '1px solid #eee',
                }}
              >
                📅 Kalender
              </a>
              <button
                type="button"
                onClick={handleLogout}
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

          {/* Välkomst- och score-kort */}
          <section
            style={{
              borderRadius: 16,
              padding: 20,
              width: '100%',
              maxWidth: 900,
              background: 'white',
              boxShadow: '0 10px 30px rgba(0,0,0,0.05)',
            }}
          >
            <h2 style={{ marginTop: 0, marginBottom: 4 }}>
              Välkommen{ownProfile ? `, ${ownProfile.full_name}` : ''}! 👋
            </h2>
            {myTotalScore !== null && myVoteCount > 0 ? (
              <p style={{ margin: 0, fontSize: 14, color: '#333' }}>
                Din totala poäng hittills är{' '}
                <strong>{myTotalScore}</strong> från{' '}
                <strong>{myVoteCount}</strong>{' '}
                röst{myVoteCount > 1 ? 'er' : ''}.
              </p>
            ) : (
              <p style={{ margin: 0, fontSize: 14, color: '#555' }}>
                Du har inte fått några betyg ännu. Be dina gäster att rösta
                efter middagarna! 😋
              </p>
            )}
          </section>

          {/* VÄRDAR */}
          <section
            style={{
              borderRadius: 16,
              padding: 20,
              width: '100%',
              maxWidth: 900,
              background: 'white',
              boxShadow: '0 10px 30px rgba(0,0,0,0.05)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: 12,
                alignItems: 'center',
              }}
            >
              <div>
                <h2 style={{ margin: 0 }}>Värdar</h2>
                <p style={{ margin: 0, fontSize: 13, color: '#555' }}>
                  Välj en värd för att ge betyg på förrätt, varmrätt och
                  efterrätt. Du kan inte rösta på dig själv.
                </p>
              </div>
            </div>

            {profilesLoading && <p>Laddar värdar…</p>}
            {profilesError && (
              <p style={{ color: 'red' }}>Fel: {profilesError}</p>
            )}

            {!profilesLoading && !profilesError && profiles.length === 0 && (
              <p>Inga värdar än. Be alla skapa konto! 🎉</p>
            )}

            {!profilesLoading && !profilesError && profiles.length > 0 && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: 16,
                  marginTop: 16,
                }}
              >
                {profiles.map((p) => {
                  const isSelf = p.id === currentUserId;
                  const isSelected = selectedProfile?.id === p.id;
                  const myRatingForHost = myRatings[p.id];
                  const hasRated = !!myRatingForHost;

                  return (
                    <div
                      key={p.id}
                      onClick={() => {
                        if (isSelf) return;
                        setSelectedProfile(p);

                        if (myRatingForHost) {
                          setStarterScore(myRatingForHost.starter_score);
                          setMainScore(myRatingForHost.main_score);
                          setDessertScore(myRatingForHost.dessert_score);
                        } else {
                          setStarterScore(5);
                          setMainScore(5);
                          setDessertScore(5);
                        }

                        setRatingMessage(null);
                        setRatingError(null);
                      }}
                      style={{
                        borderRadius: 16,
                        padding: 16,
                        border: isSelected
                          ? '2px solid #0ba29d'
                          : '1px solid #eee',
                        background: isSelf ? '#fafafa' : 'white',
                        boxShadow: isSelected
                          ? '0 6px 16px rgba(11,162,157,0.25)'
                          : '0 4px 12px rgba(0,0,0,0.04)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 8,
                        cursor: isSelf ? 'default' : 'pointer',
                        opacity: isSelf ? 0.7 : 1,
                        position: 'relative',
                      }}
                    >
                      {isSelf && (
                        <span
                          style={{
                            position: 'absolute',
                            top: 10,
                            right: 12,
                            fontSize: 11,
                            background: '#eef',
                            padding: '2px 6px',
                            borderRadius: 999,
                            color: '#334',
                          }}
                        >
                          Du
                        </span>
                      )}

                      {hasRated && !isSelf && (
                        <span
                          style={{
                            position: 'absolute',
                            top: 10,
                            right: 12,
                            fontSize: 11,
                            background: '#e6f7ec',
                            padding: '2px 6px',
                            borderRadius: 999,
                            color: '#0b8b48',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          ✅ Röstat
                        </span>
                      )}

                      {p.avatar_url ? (
                        <img
                          src={p.avatar_url}
                          alt={p.full_name}
                          style={{
                            width: 80,
                            height: 80,
                            borderRadius: '50%',
                            objectFit: 'cover',
                            border: '3px solid #eee',
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            width: 80,
                            height: 80,
                            borderRadius: '50%',
                            background: '#ddd',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 32,
                            fontWeight: 700,
                            color: '#555',
                          }}
                        >
                          {p.full_name?.charAt(0).toUpperCase()}
                        </div>
                      )}

                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontWeight: 600 }}>{p.full_name}</div>
                        <div
                          style={{
                            fontSize: 13,
                            color: '#555',
                            marginTop: 4,
                          }}
                        >
                          Värddatum: {p.host_date}
                        </div>
                      </div>

                      {!isSelf && (
                        <button
                          type="button"
                          style={{
                            marginTop: 8,
                            padding: '6px 12px',
                            borderRadius: 999,
                            border: 'none',
                            background: isSelected
                              ? 'linear-gradient(135deg, #0ba29d, #c3ec52)'
                              : 'linear-gradient(135deg, #ece9e6, #ffffff)',
                            cursor: 'pointer',
                            fontSize: 13,
                            fontWeight: 600,
                          }}
                        >
                          {hasRated
                            ? isSelected
                              ? 'Ändra betyg'
                              : 'Visa / ändra betyg'
                            : isSelected
                            ? 'Vald för betyg'
                            : 'Betygsätt'}
                        </button>
                      )}
                      {isSelf && (
                        <div
                          style={{
                            marginTop: 8,
                            fontSize: 12,
                            color: '#888',
                            textAlign: 'center',
                          }}
                        >
                          Du kan inte betygsätta dig själv
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* BETYGSDEL – snyggare kort */}
          {selectedProfile && selectedProfile.id !== currentUserId && (
            <section
              style={{
                borderRadius: 20,
                padding: 0,
                width: '100%',
                maxWidth: 700,
                background: 'white',
                boxShadow: '0 18px 40px rgba(0,0,0,0.12)',
                overflow: 'hidden',
                position: 'relative',
              }}
            >
              {/* Övre färgband + info + stäng-knapp */}
              <div
                style={{
                  background: 'linear-gradient(135deg, #ffafbd, #ffc3a0)',
                  padding: '16px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  position: 'relative',
                }}
              >
                {/* Stäng-knapp */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProfile(null);
                    setRatingMessage(null);
                    setRatingError(null);
                  }}
                  style={{
                    position: 'absolute',
                    top: 10,
                    right: 12,
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    fontSize: 20,
                    lineHeight: 1,
                    color: '#654',
                  }}
                  aria-label="Stäng betygskort"
                >
                  ×
                </button>

                {/* Avatar */}
                {selectedProfile.avatar_url ? (
                  <img
                    src={selectedProfile.avatar_url}
                    alt={selectedProfile.full_name}
                    style={{
                      width: 60,
                      height: 60,
                      borderRadius: '50%',
                      objectFit: 'cover',
                      border: '3px solid rgba(255,255,255,0.8)',
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: 60,
                      height: 60,
                      borderRadius: '50%',
                      background: 'rgba(255,255,255,0.75)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 28,
                      fontWeight: 700,
                      color: '#654',
                    }}
                  >
                    {selectedProfile.full_name?.charAt(0).toUpperCase()}
                  </div>
                )}

                {/* Text */}
                <div style={{ color: '#422' }}>
                  <h2 style={{ margin: 0, fontSize: 20 }}>
                    Betygsätt {selectedProfile.full_name}s middag
                  </h2>
                  <p style={{ margin: 0, fontSize: 13 }}>
                    Värddatum: {selectedProfile.host_date}
                  </p>
                  <p
                    style={{
                      margin: '4px 0 0',
                      fontSize: 12,
                      opacity: 0.9,
                    }}
                  >
                    Ge poäng 1–10 för förrätt, varmrätt och efterrätt. Du kan
                    alltid ändra ditt betyg senare.
                  </p>
                </div>
              </div>

              {/* Innehåll */}
              <div
                style={{
                  padding: 20,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                {ratingError && (
                  <p
                    style={{
                      color: '#b00020',
                      margin: 0,
                      background: '#fde4e7',
                      padding: '6px 10px',
                      borderRadius: 8,
                      fontSize: 13,
                    }}
                  >
                    {ratingError}
                  </p>
                )}
                {ratingMessage && (
                  <p
                    style={{
                      color: '#0b8b48',
                      margin: 0,
                      background: '#e6f7ec',
                      padding: '6px 10px',
                      borderRadius: 8,
                      fontSize: 13,
                    }}
                  >
                    {ratingMessage}
                  </p>
                )}

                <form
                  onSubmit={handleSaveRating}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 16,
                  }}
                >
                  {/* Tre kort – en per rätt */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns:
                        'repeat(auto-fit, minmax(200px, 1fr))',
                      gap: 12,
                    }}
                  >
                    {/* Förrätt */}
                    <div
                      style={{
                        borderRadius: 14,
                        border: '1px solid #f0f0f0',
                        padding: 10,
                        background: '#fffdf7',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span
                          style={{ fontWeight: 600, fontSize: 14 }}
                        >
                          🥗 Förrätt
                        </span>
                        <span
                          style={{ fontSize: 11, color: '#777' }}
                        >
                          1–10
                        </span>
                      </div>
                      <p
                        style={{
                          margin: 0,
                          fontSize: 12,
                          color: '#666',
                        }}
                      >
                        Hur bra var starten på middagen?
                      </p>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={starterScore}
                        onChange={(e) =>
                          setStarterScore(
                            Number(e.target.value) || 1
                          )
                        }
                        style={{
                          marginTop: 4,
                          width: '100%',
                          padding: '8px 10px',
                          borderRadius: 999,
                          border: '1px solid #ddd',
                          textAlign: 'center',
                          fontWeight: 600,
                        }}
                      />
                    </div>

                    {/* Varmrätt */}
                    <div
                      style={{
                        borderRadius: 14,
                        border: '1px solid #f0f0f0',
                        padding: 10,
                        background: '#f7fffb',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span
                          style={{ fontWeight: 600, fontSize: 14 }}
                        >
                          🍝 Varmrätt
                        </span>
                        <span
                          style={{ fontSize: 11, color: '#777' }}
                        >
                          1–10
                        </span>
                      </div>
                      <p
                        style={{
                          margin: 0,
                          fontSize: 12,
                          color: '#666',
                        }}
                      >
                        Huvudnumret – smak, mättnad, helhet?
                      </p>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={mainScore}
                        onChange={(e) =>
                          setMainScore(
                            Number(e.target.value) || 1
                          )
                        }
                        style={{
                          marginTop: 4,
                          width: '100%',
                          padding: '8px 10px',
                          borderRadius: 999,
                          border: '1px solid #ddd',
                          textAlign: 'center',
                          fontWeight: 600,
                        }}
                      />
                    </div>

                    {/* Efterrätt */}
                    <div
                      style={{
                        borderRadius: 14,
                        border: '1px solid #f0f0f0',
                        padding: 10,
                        background: '#fff7fe',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span
                          style={{ fontWeight: 600, fontSize: 14 }}
                        >
                          🍰 Efterrätt
                        </span>
                        <span
                          style={{ fontSize: 11, color: '#777' }}
                        >
                          1–10
                        </span>
                      </div>
                      <p
                        style={{
                          margin: 0,
                          fontSize: 12,
                          color: '#666',
                        }}
                      >
                        Hur bra avslutades kvällen?
                      </p>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={dessertScore}
                        onChange={(e) =>
                          setDessertScore(
                            Number(e.target.value) || 1
                          )
                        }
                        style={{
                          marginTop: 4,
                          width: '100%',
                          padding: '8px 10px',
                          borderRadius: 999,
                          border: '1px solid #ddd',
                          textAlign: 'center',
                          fontWeight: 600,
                        }}
                      />
                    </div>
                  </div>

                  {/* Spara-knapp */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      marginTop: 4,
                    }}
                  >
                    <button
                      type="submit"
                      disabled={ratingSaving}
                      style={{
                        padding: '8px 18px',
                        borderRadius: 999,
                        border: 'none',
                        cursor: 'pointer',
                        fontWeight: 600,
                        background:
                          'linear-gradient(135deg, #c3ec52, #0ba29d)',
                        color: '#222',
                        boxShadow:
                          '0 6px 15px rgba(0,0,0,0.15)',
                        opacity: ratingSaving ? 0.7 : 1,
                      }}
                    >
                      {ratingSaving ? 'Sparar…' : 'Spara betyg'}
                    </button>
                  </div>
                </form>
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
