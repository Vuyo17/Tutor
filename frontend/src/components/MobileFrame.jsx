function MobileFrame({ children }) {
  return (
    <div className="app-shell">
      <div className="phone-frame">{children}</div>
    </div>
  )
}

export default MobileFrame