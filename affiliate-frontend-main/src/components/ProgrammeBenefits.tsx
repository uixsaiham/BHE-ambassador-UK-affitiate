import { Icon } from "@/components/AmbassadorDesign";

export default function ProgrammeBenefits() {
  return (
    <section className="amb-section amb-container amb-reveal amb-outcomes" aria-labelledby="benefits-heading">
      <div className="amb-section-heading">
        
        <h2 id="benefits-heading">What everyone gets</h2>
        <p>Your friend gets expert support. You get recognised for making it happen.</p>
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
          <h3>An impact to be proud of.</h3>
          <p>Recognition that grows with you.</p><span className="amb-outcome-watermark" aria-hidden="true"><Icon name="spark" size={150}/></span></div>
          <ul>{["Ambassador certificate and badge", "Exclusive training sessions", "Reference letter for your CV", "Ambassador events"].map(text => <li key={text}><Icon name="check" size={17}/>{text}</li>)}</ul>
          <a href="#levels">Explore ambassador levels <Icon name="arrow" size={18}/></a>
        </article>
      </div>
    </section>
  );
}
