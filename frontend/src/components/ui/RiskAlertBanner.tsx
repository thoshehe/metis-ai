import React, { useState } from 'react';
import { AlertCircle, AlertTriangle, AlertOctagon, Info, X, ChevronRight } from 'lucide-react';
import { usePlanningRisks } from '../../hooks/usePlanningRisks';
import { RiskSeverity } from '../../types';
import { cn } from '../../lib/utils';

export interface RiskAlertBannerProps {
  className?: string;
  horizonDays?: number;
  dismissible?: boolean;
  onDismiss?: () => void;
}

const SEVERITY_CONFIG: Record<
  RiskSeverity,
  {
    icon: React.ComponentType<{ className?: string }>;
    badgeBg: string;
    badgeText: string;
    cardBg: string;
    border: string;
    label: string;
  }
> = {
  CRITICAL: {
    icon: AlertOctagon,
    badgeBg: 'bg-rose-500/20',
    badgeText: 'text-rose-400 border border-rose-500/30',
    cardBg: 'bg-gradient-to-r from-rose-950/40 via-rose-900/20 to-black/30',
    border: 'border-rose-500/40 shadow-[0_0_20px_rgba(244,63,94,0.15)]',
    label: 'Critical Risk',
  },
  HIGH: {
    icon: AlertTriangle,
    badgeBg: 'bg-amber-500/20',
    badgeText: 'text-amber-400 border border-amber-500/30',
    cardBg: 'bg-gradient-to-r from-amber-950/40 via-amber-900/20 to-black/30',
    border: 'border-amber-500/40 shadow-[0_0_20px_rgba(245,158,11,0.15)]',
    label: 'High Risk',
  },
  MEDIUM: {
    icon: AlertCircle,
    badgeBg: 'bg-yellow-500/20',
    badgeText: 'text-yellow-400 border border-yellow-500/30',
    cardBg: 'bg-gradient-to-r from-yellow-950/30 via-yellow-900/15 to-black/30',
    border: 'border-yellow-500/30',
    label: 'Medium Risk',
  },
  LOW: {
    icon: Info,
    badgeBg: 'bg-blue-500/20',
    badgeText: 'text-blue-400 border border-blue-500/30',
    cardBg: 'bg-gradient-to-r from-blue-950/30 via-indigo-900/15 to-black/30',
    border: 'border-blue-500/30',
    label: 'Low Risk',
  },
};

export const RiskAlertBanner: React.FC<RiskAlertBannerProps> = ({
  className,
  horizonDays = 7,
  dismissible = true,
  onDismiss,
}) => {
  const { highestSeverityRisk, risks, isLoading, isError } = usePlanningRisks({ horizonDays });
  const [isDismissed, setIsDismissed] = useState(false);

  if (isLoading || isError || isDismissed || !highestSeverityRisk) {
    return null;
  }

  const config = SEVERITY_CONFIG[highestSeverityRisk.severity] || SEVERITY_CONFIG.MEDIUM;
  const Icon = config.icon;
  const otherRisksCount = risks.length - 1;

  const handleDismiss = () => {
    setIsDismissed(true);
    onDismiss?.();
  };

  return (
    <div
      data-testid="risk-alert-banner"
      className={cn(
        'relative rounded-xl border p-4 backdrop-blur-md transition-all duration-200',
        config.cardBg,
        config.border,
        className
      )}
      role="alert"
    >
      <div className="flex items-start gap-3.5">
        <div className="mt-0.5 flex-shrink-0 text-white">
          <Icon className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              data-testid="highest-risk-severity"
              className={cn(
                'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold uppercase tracking-wider',
                config.badgeBg,
                config.badgeText
              )}
            >
              {config.label}
            </span>

            <h4
              data-testid="highest-risk-title"
              className="text-sm font-semibold text-white/95 truncate"
            >
              {highestSeverityRisk.title}
            </h4>

            {otherRisksCount > 0 && (
              <span className="text-xs text-white/50 font-medium">
                +{otherRisksCount} other {otherRisksCount === 1 ? 'risk' : 'risks'}
              </span>
            )}
          </div>

          <p
            data-testid="highest-risk-explanation"
            className="mt-1 text-xs leading-relaxed text-white/80"
          >
            {highestSeverityRisk.explanation}
          </p>

          {highestSeverityRisk.suggestedAction && (
            <div
              data-testid="highest-risk-suggested-action"
              className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-white/90 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 w-fit"
            >
              <ChevronRight className="h-3.5 w-3.5 opacity-70 flex-shrink-0" />
              <span>{highestSeverityRisk.suggestedAction.description}</span>
            </div>
          )}
        </div>

        {dismissible && (
          <button
            type="button"
            data-testid="dismiss-risk-banner-btn"
            onClick={handleDismiss}
            className="flex-shrink-0 rounded-lg p-1 text-white/40 hover:text-white/80 hover:bg-white/10 transition-colors"
            aria-label="Dismiss risk banner"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
};
