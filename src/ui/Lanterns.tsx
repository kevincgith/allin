// A pair of New Year lanterns, hung at the sides of the lobby's table.
export const Lanterns = () => (
  <>
    {(["left", "right"] as const).map((side) => (
      <svg key={side} className={`lantern ${side}`} viewBox="0 0 60 130" aria-hidden="true">
        <path d="M30 0v24M30 84v10" stroke="#f0c65a" strokeWidth="2.5" />
        <path d="M24 98l-3 28M30 98v32M36 98l3 28" stroke="#e0402f" strokeWidth="3.5" strokeLinecap="round" />
        <ellipse cx="30" cy="54" rx="27" ry="27" fill="#d92b36" /><ellipse cx="30" cy="54" rx="17" ry="27" fill="#ec4a42" /><ellipse cx="30" cy="54" rx="6.5" ry="27" fill="#ff7a5c" />
        <path d="M18 27h24v6H18zM18 75h24v6H18z" fill="#f0c65a" /><circle cx="30" cy="95" r="4.5" fill="#f0c65a" />
      </svg>
    ))}
  </>
);
