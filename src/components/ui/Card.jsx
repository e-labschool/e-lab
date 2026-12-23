export default function Card({ children, className = "", as: Component = "div", ...rest }) {
  return (
    <Component className={`elab-card ${className}`} {...rest}>
      {children}
    </Component>
  );
}
