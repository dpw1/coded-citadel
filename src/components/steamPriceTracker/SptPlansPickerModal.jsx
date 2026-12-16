import SptModal from './SptModal'

export default function SptPlansPickerModal({ onClose, billingSwitch, planCards }) {
  return (
    <SptModal
      onClose={onClose}
      title="Choose a plan"
      titleId="spt-plans-title"
      size="plans"
      scrollBody
    >
      <p className="CC__spt-checkout__copy">Pick Plus or Pro. Checkout opens in a new tab when you are ready.</p>
      {billingSwitch}
      {planCards}
    </SptModal>
  )
}