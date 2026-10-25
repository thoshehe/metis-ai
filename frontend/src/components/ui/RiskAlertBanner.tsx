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
    iconColor: string;
    label: string;
  }
> = {
  CRITICAL: {
    icon: AlertOctagon,
    badgeBg: 'bg-[#EED8D8]',
    badgeText: 'text-[#A8424B] border border-[#E4C5C5]',
    cardBg: 'bg-[#F5ECEB]',
    border: 'border-[#E4C5C5]',
    iconColor: 'text-[#A8424B]',
    label: 'Critical Risk',
  },
  HIGH: {
    icon: AlertTriangle,
    badgeBg: 'bg-[#EFE3D5]',
    badgeText: 'text-[#82434A] border border-[#DFD0C0]',
    cardBg: 'bg-[#F8F1EB]',
    border: 'border-[#DFD0C0]',
    iconColor: 'text-[#82434A]',
    label: 'High Risk',
  },
  MEDIUM: {
    icon: AlertCircle,
    badgeBg: 'bg-[#ECE5D4]',
    badgeText: 'text-[#75685D] border border-[#DED6C4]',
    cardBg: 'bg-[#F6F2E8]',
    border: 'border-[#DED6C4]',
    iconColor: 'text-[#75685D]',
    label: 'Medium Risk',
  },
  LOW: {
    icon: Info,
    badgeBg: 'bg-[#EBE6D8]',
    badgeText: 'text-[#87947A] border border-[#D4CDBD]',
    cardBg: 'bg-[#F7F4EB]',
    border: 'border-[#D4CDBD]',
    iconColor: 'text-[#87947A]',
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
        'relative rounded-xl border p-4 transition-all duration-150',
        config.cardBg,
        config.border,
        className
      )}
      role="alert"
    >
      <div className="flex items-start gap-3.5">
        <div className={cn('mt-0.5 flex-shrink-0', config.iconColor)}>
          <Icon className="h-4 w-4" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              data-testid="highest-risk-severity"
              className={cn(
                'inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider',
                config.badgeBg,
                config.badgeText
              )}
            >
              {config.label}
            </span>

            <h4
              data-testid="highest-risk-title"
              className="text-xs sm:text-sm font-semibold text-[#202124] truncate"
            >
              {highestSeverityRisk.title}
            </h4>

            {otherRisksCount > 0 && (
              <span className="text-xs text-[#8E8E8A] font-medium">
                +{otherRisksCount} other {otherRisksCount === 1 ? 'risk' : 'risks'}
              </span>
            )}
          </div>

          <p
            data-testid="highest-risk-explanation"
            className="mt-1 text-xs leading-relaxed text-[#5F6368]"
          >
            {highestSeverityRisk.explanation}
          </p>

          {highestSeverityRisk.suggestedAction && (
            <div
              data-testid="highest-risk-suggested-action"
              className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-[#202124] bg-white border border-[#E6E5E1] rounded-lg px-2.5 py-1.5 w-fit shadow-xs"
            >
              <ChevronRight className="h-3.5 w-3.5 text-[#8E8E8A] flex-shrink-0" />
              <span>{highestSeverityRisk.suggestedAction.description}</span>
            </div>
          )}
        </div>

        {dismissible && (
          <button
            type="button"
            data-testid="risk-alert-dismiss"
            onClick={handleDismiss}
            className="flex-shrink-0 rounded-lg p-1 text-[#8E8E8A] hover:bg-black/5 hover:text-[#202124] transition-colors cursor-pointer"
            aria-label="Dismiss alert"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
};
