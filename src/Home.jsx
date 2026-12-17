import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Flame, PackageCheck, HeartHandshake, Trophy, Sparkles, Users } from 'lucide-react';
import SplashIntro from '@/components/SplashIntro';
import Hero from '@/components/Hero';
import ItemRail from '@/components/ItemRail';
import SectionHeader from '@/components/SectionHeader';
import FeedSection from '@/components/FeedSection';
import ClaimDialog from '@/components/ClaimDialog';
import ReportDialog from '@/components/ReportDialog';
import StatCard from '@/components/StatCard';
import { asArray, callFunction, loadCategories } from '@/lib/api';
import { FALLBACK_CATEGORIES } from '@/lib/constants';
import { useAuth } from '@/lib/AuthContext';

const EMPTY_STATS = { reunited: 0, open: 0, helpers: 0 };

export default function Home() {
  const { user, navigateToLogin } = useAuth();
  const [stats, setStats] = useState(EMPTY_STATS);
  const [rails, setRails] = useState({ lost: [], found: [], returned: [] });
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);
  const [finders, setFinders] = useState([]);
  const [claimTarget, setClaimTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [reunited, open, helpers, loadedCategories, leaderboard] = await Promise.all([
        base44.entities.Item.count({ status: 'returned' }).catch(() => 0),
        base44.entities.Item
          .count({
            is_hidden: { $ne: true },
            status: { $in: ['lost', 'found', 'claim_pending', 'under_review', 'approved_handover'] },
          })
          .catch(() => 0),
        base44.entities.Profile.count({ total_points: { $gt: 0 } }).catch(() => 0),
        loadCategories(),
        callFunction('getLeaderboard', { range: 'all' }),
      ]);
      if (cancelled) return;
      setStats({
        reunited: Number(reunited) || 0,
        open: Number(open) || 0,
        helpers: Number(helpers) || 0,
      });
      setCategories(loadedCategories.length ? loadedCategories : FALLBACK_CATEGORIES);
      setFinders((leaderboard.data?.entries || []).slice(0, 4));

      const [lost, found, returned] = await Promise.all([
        base44.entities.Item.filter({ type: 'lost', is_hidden: { $ne: true } }, { sort: '-created_date', limit: 8 }),
        base44.entities.Item.filter(
          { type: 'found', is_hidden: { $ne: true }, status: 'found' },
          { sort: '-created_date', limit: 8 },
        ),
        base44.entities.Item.filter({ status: 'returned' }, { sort: '-updated_date', limit: 8 }),
      ]);
      if (cancelled) return;
      setRails({ lost: asArray(lost), found: asArray(found), returned: asArray(returned) });
    })();
    return () => {
      cancelled = true;
    };
  }, [version]);

  const handleClaim = (item) => {
    if (!user) {
      navigateToLogin();
      return;
    }
    setClaimTarget(item);
  };

  const handleReport = (item) => {
    if (!user) {
      navigateToLogin();
      return;
    }
    setReportTarget(item);
  };

  return (
    <div className="space-y-14">
      <SplashIntro />
      <Hero stats={stats} query="" onQuery={() => {}} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={HeartHandshake} label="Items reunited" value={stats.reunited} accent="emerald" />
        <StatCard icon={PackageCheck} label="Open cases" value={stats.open} accent="violet" />
        <StatCard icon={Users} label="Community helpers" value={stats.helpers} accent="teal" />
        <StatCard icon={Trophy} label="Aura awarded" value={stats.helpers * 45} accent="amber" />
      </div>

      <ItemRail
        title="Recently Lost"
        subtitle="Help a neighbour get their things back"
        icon={Flame}
        accent="rose"
        moreLink="/lost"
        items={rails.lost}
      />

      <ItemRail
        title="Recently Found"
        subtitle="Someone is looking for these right now"
        icon={PackageCheck}
        accent="teal"
        moreLink="/found"
        items={rails.found}
      />

      <ItemRail
        title="Recently Returned"
        subtitle="Happy endings from this community"
        icon={HeartHandshake}
        accent="emerald"
        moreLink="/found"
        items={rails.returned}
      />

      <section>
        <SectionHeader
          title="Community Feed"
          subtitle="Every lost and found report around campus"
          icon={Sparkles}
        />
        <FeedSection
          key={version}
          mode="all"
          categories={categories}
          currentUserId={user?.id}
          onClaim={handleClaim}
          onReport={handleReport}
        />
      </section>

      {!!finders.length && (
        <section>
          <SectionHeader
            title="Top Finders"
            subtitle="Community heroes who returned the most items"
            icon={Trophy}
          />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {finders.map((finder) => (
              <div key={finder.user_id} className="soft-card flex items-center gap-3 p-4">
                <div className="relative">
                  <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600 to-cyan-500 font-extrabold text-white">
                    {finder.avatar_url ? (
                      <img src={finder.avatar_url} alt="" className="h-full w-full object-cover" />
                    ) : (
                      (finder.display_name || '?').slice(0, 1)
                    )}
                  </div>
                  <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-[10px] font-extrabold text-amber-900">
                    {finder.rank}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-extrabold text-slate-900">{finder.display_name}</div>
                  <div className="text-xs font-semibold text-slate-500">
                    {finder.total_points} Aura · {finder.items_returned} returned
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <ClaimDialog
        open={Boolean(claimTarget)}
        onOpenChange={(open) => !open && setClaimTarget(null)}
        item={claimTarget}
        user={user}
        onRequireLogin={navigateToLogin}
        onFinished={() => setVersion((value) => value + 1)}
      />

      <ReportDialog
        open={Boolean(reportTarget)}
        onOpenChange={(open) => !open && setReportTarget(null)}
        targetType="item"
        targetId={reportTarget?.id}
        targetLabel={reportTarget?.title}
      />
    </div>
  );
}