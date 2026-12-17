import { useEffect, useState } from 'react';
import { Flame, PackageCheck } from 'lucide-react';
import FeedSection from '@/components/FeedSection';
import ClaimDialog from '@/components/ClaimDialog';
import ReportDialog from '@/components/ReportDialog';
import { loadCategories } from '@/lib/api';
import { FALLBACK_CATEGORIES } from '@/lib/constants';
import { useAuth } from '@/lib/AuthContext';

export default function Browse({ mode = 'lost' }) {
  const { user, navigateToLogin } = useAuth();
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);
  const [claimTarget, setClaimTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadCategories().then((rows) => {
      if (!cancelled && rows.length) setCategories(rows);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const isLost = mode === 'lost';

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
    <div className="space-y-6">
      <header className="soft-card flex items-center gap-4 p-5">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${
            isLost ? 'from-rose-500 to-fuchsia-500' : 'from-teal-400 to-cyan-500'
          } text-white shadow-lg`}
        >
          {isLost ? <Flame className="h-6 w-6" /> : <PackageCheck className="h-6 w-6" />}
        </div>
        <div>
          <h1 className="font-display text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            {isLost ? 'Lost items' : 'Found items'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isLost
              ? 'Everything reported missing around campus. Seen it? Reach out or claim nothing — just help.'
              : 'Items handed in and waiting for their owner. Claiming asks a few private verification questions.'}
          </p>
        </div>
      </header>

      <FeedSection
        key={`${mode}-${version}`}
        mode={mode}
        categories={categories}
        currentUserId={user?.id}
        onClaim={handleClaim}
        onReport={handleReport}
      />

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