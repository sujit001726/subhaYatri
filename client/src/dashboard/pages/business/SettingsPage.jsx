// Business settings: account and company details on file.
// Registration details are verified, so changes go through SubhaYatri support.

import { useAuth } from '../../../lib/auth.jsx'
import { KeyValue, PageHeader, Panel, StatusBadge } from '../../components/ui.jsx'
import { field } from '../../lib.js'
import { roleLabel } from '../../navigation.js'

export default function SettingsPage() {
  const { user } = useAuth()
  const company = user.company || {}

  return (
    <div className="dpage">
      <PageHeader title="Settings" description="Account and company details on file with SubhaYatri." />
      <div className="dgrid">
        <Panel title="Account">
          <KeyValue
            items={[
              { label: 'Full Name', value: user.fullName },
              { label: 'Email', value: user.email },
              { label: 'Role', value: roleLabel(user.role) },
              { label: 'Status', value: <StatusBadge status={user.status || 'active'} /> },
            ]}
          />
        </Panel>
        <Panel title="Company">
          <KeyValue
            items={[
              { label: 'Company Name', value: company.name || '—' },
              { label: 'Registration No.', value: field(company, 'registrationNo') || 'On file' },
              { label: 'PAN No.', value: field(company, 'panNo') || 'On file' },
              { label: 'Address', value: company.address || 'On file' },
            ]}
          />
          <p className="dnote-text">
            Registration details are verified documents. To change them, email support@subhayatri.com from your registered address.
          </p>
        </Panel>
      </div>
    </div>
  )
}
