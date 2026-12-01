const SURFACE_VARIANTS = {
  default:
    "bg-[#FFFDF9] border border-[#E7DFD3]/90 shadow-[0_4px_20px_-4px_rgba(28,25,23,0.07),0_2px_6px_-1px_rgba(28,25,23,0.03)] transition-all duration-200",
  tinted:
    "bg-[#FAF6F0] border border-[#E7DFD3]/80 shadow-[inset_0_1px_2px_rgba(28,25,23,0.03)]",
  interactive:
    "bg-[#FFFDF9] border border-[#E7DFD3]/90 shadow-[0_4px_20px_-4px_rgba(28,25,23,0.07),0_2px_6px_-1px_rgba(28,25,23,0.03)] transition-all duration-200 hover:-translate-y-1 hover:border-emerald-300/90 hover:shadow-[0_14px_30px_-8px_rgba(27,67,50,0.14),0_4px_12px_-2px_rgba(16,185,129,0.1)]",
};

export function Card({
  variant = "default",
  title = null,
  subtitle = null,
  action = null,
  noPadding = false,
  className = "",
  children,
  ...props
}) {
  const hasConvenienceHeader = title != null || subtitle != null || action != null;

  return (
    <section
      className={`rounded-[28px] ${SURFACE_VARIANTS[variant] || SURFACE_VARIANTS.default} ${
        noPadding || !hasConvenienceHeader ? "" : "p-5 sm:p-7"
      } ${!hasConvenienceHeader && !noPadding ? "p-5 sm:p-7" : ""} ${className}`}
      {...props}
    >
      {hasConvenienceHeader && (
        <div
          className={`flex flex-wrap items-start justify-between gap-3 ${
            noPadding ? "px-5 sm:px-7 pt-5 sm:pt-7 pb-4" : "mb-4"
          }`}
        >
          <div className="min-w-0">
            {title && (
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-stone-900">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs sm:text-sm text-stone-500 mt-1 leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function CardHeader({ className = "", children, ...props }) {
  return (
    <div className={`pb-4 border-b border-stone-100 mb-4 ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardContent({ className = "", children, ...props }) {
  return (
    <div className={className} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ className = "", children, ...props }) {
  return (
    <div className={`pt-4 mt-4 border-t border-stone-100 ${className}`} {...props}>
      {children}
    </div>
  );
}

export default Card;
