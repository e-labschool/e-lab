import { Link } from "react-router-dom";

// Shared visual variants. Existing callers can still use utility classes to
// adjust spacing, colour or alignment. Routing and events remain unchanged.
const VARIANTS = new Set(["primary", "secondary", "ghost", "danger"]);
const SIZES = new Set(["sm", "md", "lg"]);

export default function Button({
  as,
  to,
  href,
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...rest
}) {
  const safeVariant = VARIANTS.has(variant) ? variant : "primary";
  const safeSize = SIZES.has(size) ? size : "md";
  const classes = `elab-button elab-button--${safeVariant} elab-button--${safeSize} ${className}`;

  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {children}
      </Link>
    );
  }
  if (href) {
    return (
      <a href={href} className={classes} {...rest}>
        {children}
      </a>
    );
  }
  const Component = as || "button";
  return (
    <Component className={classes} {...rest}>
      {children}
    </Component>
  );
}
