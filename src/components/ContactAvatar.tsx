import React, { useState } from 'react';
import { PhoneContact } from '../game/phoneData';

interface ContactAvatarProps {
  contact: PhoneContact;
  sizeClass?: string;
  textClass?: string;
  ringClass?: string;
}

export const ContactAvatar: React.FC<ContactAvatarProps> = ({
  contact,
  sizeClass = 'h-10 w-10',
  textClass = 'text-xs',
  ringClass = 'border border-white/15',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full ${sizeClass} ${contact.avatarBg} ${ringClass} font-bold text-white select-none`}
    >
      {!imgFailed ? (
        <img
          src={contact.photoUrl}
          alt={contact.nameEn}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <span className={textClass}>{contact.initials}</span>
      )}
    </div>
  );
};
