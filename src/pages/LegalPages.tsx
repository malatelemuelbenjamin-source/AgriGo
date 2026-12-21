import React from 'react';
import { SecondaryButton } from '../components/shared/Buttons';

export const HelpCenterPage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => (
  <div className="mx-auto max-w-3xl space-y-8 px-5 py-14 sm:px-6">
    <div>
      <p className="text-xs font-medium text-[#795548]">Help Center</p>
      <h1 className="mt-2 text-3xl font-semibold text-[#14532D]">Frequently Asked Questions</h1>
    </div>
    <div className="space-y-4">
      {[
        {
          q: 'Is farmer registration free on AgriGo?',
          a: 'Yes. Creating a farmer profile and publishing basic agricultural product listings are free.',
        },
        {
          q: 'How does farm verification work?',
          a: 'AgriGo never marks accounts verified automatically. Farmers submit a profile review request which is checked manually by an administrator.',
        },
        {
          q: 'Why is the Marketplace empty right now?',
          a: 'AgriGo never populates fake products, fake farmer profiles, or fabricated transactions. Listings appear live once registered growers publish them.',
        },
        {
          q: 'Can I install AgriGo on my Android or iPhone home screen?',
          a: 'Yes. AgriGo is an installable Progressive Web App. Use the Install App button when supported or Add to Home Screen in Safari.',
        },
      ].map((item) => (
        <div key={item.q} className="rounded-xl border border-[#E0E5DC] bg-white p-5">
          <h2 className="text-base font-semibold text-[#142119]">{item.q}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#4E5D53]">{item.a}</p>
        </div>
      ))}
    </div>
    <SecondaryButton onClick={() => onNavigate('/contact')}>Contact Support</SecondaryButton>
  </div>
);

export const PrivacyPolicyPage: React.FC = () => (
  <div className="mx-auto max-w-3xl space-y-5 px-5 py-14 text-sm leading-relaxed text-[#4E5D53] sm:px-6">
    <h1 className="text-3xl font-semibold text-[#14532D]">Privacy Policy</h1>
    <p>
      AgriGo separates private account information (email address, mobile number, and street
      address) from public farm storefronts. Private contact details are restricted strictly to the
      account owner and authorized administrators through Firestore security rules.
    </p>
    <p>
      Role assignments prevent users from granting themselves administrator privileges. Media
      uploads are validated for image file type and size before storage.
    </p>
    <p>
      Location coordinates for delivery tracking are never recorded without explicit user consent.
      Uploaded photos submitted for AI crop observations are processed transiently and are not
      stored on AI servers.
    </p>
    <p>
      <strong>Data Retention &amp; Account Deletion:</strong> Operational farm, order, and financial
      ledger records are retained for accounting and audit integrity. Users may request account
      review or deletion through the Contact Support page. Automated self-service deletion is not
      yet enabled in this release; verified requests are handled manually by AgriGo administrators.
    </p>
    <p>
      <strong>Philippine Privacy Notice:</strong> AgriGo is designed with data minimization and role
      isolation principles in mind. Formal compliance certification under the Data Privacy Act of
      2012 (RA 10173) requires independent legal review before public nationwide launch.
    </p>
  </div>
);

export const TermsPage: React.FC = () => (
  <div className="mx-auto max-w-3xl space-y-5 px-5 py-14 text-sm leading-relaxed text-[#4E5D53] sm:px-6">
    <h1 className="text-3xl font-semibold text-[#14532D]">Terms and Conditions</h1>
    <p>
      By using AgriGo, you agree to publish truthful farm, product, and transaction details. Basic
      farmer registration and basic listings are free. Optional premium tools or commissions apply
      only where transparently disclosed and confirmed.
    </p>
    <p>
      <strong>Payment Processing Notice:</strong> Online card and e-wallet payment gateways are not
      configured in this release. AgriGo does not collect card details or process automated online
      card charges.
    </p>
    <p>
      AgriGo does not guarantee harvest yields, market prices, assistance approvals, or business
      profits, and does not claim official government partnership, endorsement, or integration
      without formal documented authorization.
    </p>
    <p>
      Abusive content, misleading verification claims, or unsafe agricultural instructions may be
      moderated or removed by platform administrators.
    </p>
  </div>
);
