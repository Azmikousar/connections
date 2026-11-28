import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// Approved categories (cached for the session)
let cache = null;

export function useCategories() {
  const [cats, setCats] = useState(cache || []);
  useEffect(() => {
    if (cache) return;
    supabase
      .from('categories')
      .select('id,name')
      .eq('status', 'approved')
      .order('name')
      .then(({ data }) => {
        if (data && data.length) {
          cache = data;
          setCats(data);
        }
      })
      .catch(() => {});
  }, []);
  return cats;
}

export function priceText(s) {
  if (s.pricing_type === 'quote' || s.price == null) return 'Quote on request';
  const n = Number(s.price).toLocaleString('en-IN');
  return s.pricing_type === 'hourly' ? `₹${n}/hr` : `₹${n}`;
}

export function dbError(error) {
  if (!error) return '';
  if (/does not exist|schema cache|relation/i.test(error.message))
    return 'The database tables are missing. Run supabase/phase1_business.sql in the Supabase SQL Editor.';
  return error.message;
}
