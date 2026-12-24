/** Vector approximation of the founder-selected marks; preserve the approved reference artwork. */
export function BrandSymbol({product="novara"}:{product?:"novara"|"noxaya"}){
 return <svg className="brand-symbol" width="36" height="36" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
 {product==="novara"?<>
 <path className="brand-navy" fill="#091c60" d="M3 25 27 9 69 36 69 67 27 40 3 54Z"/>
 <path className="brand-blue" fill="#0651f0" d="M74 6 98 20 98 43 74 59Z"/>
 <path className="brand-blue" fill="#0651f0" d="M3 59 28 44 28 94 3 79Z"/>
 <path className="brand-navy" fill="#091c60" d="M34 51 70 74 98 55 98 82 69 96 34 74Z"/>
 </>:<>
 <path className="brand-navy" fill="#091c60" d="M19 80C-7 57 3 22 29 7 51 -6 80 4 88 24 96 43 77 48 64 48H49C32 48 22 61 19 80Z"/>
 <path className="brand-blue" fill="#0651f0" d="M26 88V80C26 62 38 55 51 55H67C79 55 88 49 94 40 97 36 100 39 100 43V64C100 83 84 97 65 97H34C29 97 26 94 26 88Z"/>
 </>}</svg>;
}
export function BrandLockup({product="novara"}:{product?:"novara"|"noxaya"}){
 return <span className="brand-lockup"><BrandSymbol product={product}/><span className="brand-type"><strong>{product==="novara"?"NOVARA":"NOXAYA"}</strong><small>{product==="novara"?"by fhavee":"by NOVARA"}</small></span></span>;
}
