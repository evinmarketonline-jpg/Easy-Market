import { useState } from 'react';
import { Package } from 'lucide-react';
import type { Product } from '../types';
import { COLOR_TONE_CLASSES, PRODUCT_ICON_MAP, type ProductIconKey } from './CategoryMeta';

interface ProductVisualProps {
  product: Pick<Product, 'name' | 'image' | 'iconKey' | 'colorTone'>;
  className?: string;
  iconSize?: number;
}

export function ProductVisual({ product, className = '', iconSize = 28 }: ProductVisualProps) {
  const [imgError, setImgError] = useState(false);

  if (product.image && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-slate-100 dark:bg-slate-800 ${className}`}>
        <img
          src={product.image}
          alt={product.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  const key = (product.iconKey as ProductIconKey) || 'package';
  const Icon = PRODUCT_ICON_MAP[key] || Package;
  const toneClass = COLOR_TONE_CLASSES[product.colorTone ?? 'slate'] ?? COLOR_TONE_CLASSES.slate;

  return (
    <div className={`flex items-center justify-center ${toneClass} ${className}`}>
      <Icon style={{ width: iconSize, height: iconSize }} strokeWidth={1.75} />
    </div>
  );
}
