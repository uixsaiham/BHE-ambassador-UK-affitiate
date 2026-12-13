import { Icon } from "@/components/AmbassadorDesign";

export default function ProgrammeBenefits() {
  return (
    <section className="amb-section amb-container amb-reveal amb-outcomes" aria-labelledby="benefits-heading">
      <div className="amb-section-heading">
        
        <h2 id="benefits-heading">What everyone gets</h2>
        <p>Your friend gets expert support. You can earn £500 for an eligible enrolment.</p>
      </div>
      <div className="amb-outcome-connection"><span>You</span><b>+</b><span>Your friend</span></div>
      <div className="amb-benefits amb-outcome-grid">
        <article className="amb-card amb-outcome-card">
          <div className="amb-outcome-header"><div className="amb-outcome-top"><span className="amb-outcome-symbol"><Icon name="cap" size={30}/></span><span className="amb-outcome-tag">FOR YOUR FRIEND</span></div>
          <h3>A clearer next step.</h3>
          <p>Free guidance. Their future, their choice.</p><span className="amb-outcome-watermark" aria-hidden="true"><Icon name="cap" size={150}/></span></div>
          <ul>{["One-to-one advisor session", "Course and university matching", "Application support"].map(text => <li key={text}><Icon name="check" size={17}/>{text}</li>)}</ul>
          <a href="#how-it-works">See how it works <Icon name="arrow" size={18}/></a>
        </article>
        <article className="amb-card amb-outcome-card amb-outcome-ambassador">
          <div className="amb-outcome-header"><div className="amb-outcome-top"><span className="amb-outcome-symbol"><Icon name="spark" size={30}/></span><span className="amb-outcome-tag">FOR YOU</span></div>
          <h3 className="amb-enrolment-heading">£500 per eligible enrolment.</h3>
          <p>Paid in two £250 instalments.</p><span className="amb-outcome-watermark" aria-hidden="true"><Icon name="spark" size={150}/></span></div>
          <ul>{["First £250: typically 4–6 months after enrolment", "Second £250: typically 9–12 months after enrolment", "Payments depend on BHE Uni receiving university payments", "Subject to enrolment verification and compliance approval"].map(text => <li key={text}><Icon name="check" size={17}/>{text}</li>)}</ul>
          <a href="/rewards-terms-and-conditions">View reward terms <Icon name="arrow" size={18}/></a>
        </article>
      </div>
    </section>
  );
}
