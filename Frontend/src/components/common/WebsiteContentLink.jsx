import React from 'react';
import { Link } from 'react-router-dom';

export default function WebsiteContentLink({
  content,
  defaultTo = '/',
  className = '',
  children,
}) {
  const destination = content?.ctaDestination || defaultTo;
  const label = children || content?.ctaLabel;

  if (/^https:\/\//i.test(destination)) {
    return (
      <a href={destination} target="_blank" rel="noreferrer" className={className}>
        {label}
      </a>
    );
  }

  return <Link to={destination} className={className}>{label}</Link>;
}
