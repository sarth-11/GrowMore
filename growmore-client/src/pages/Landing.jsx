import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import StatusPill from '../components/StatusPill';
import { FeatureCard, StepCard } from '../components/AnimatedCards';
import heroArt from '../assets/landing/hero.svg';
import demoCover from '../assets/landing/demo-cover.svg';
import stepAccount from '../assets/landing/step-account.svg';
import stepLaunch from '../assets/landing/step-launch.svg';
import stepPledge from '../assets/landing/step-pledge.svg';
import stepGrow from '../assets/landing/step-grow.svg';
import './Landing.css';

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const iconProps = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

const FEATURES = [
  {
    title: 'A clear goal',
    text: 'Every Startup has a funding target and a deadline, so creators and backers both know exactly what success looks like, and when.',
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="5" />
        <circle cx="12" cy="12" r="1" />
      </svg>
    ),
  },
  {
    title: 'Progress in the open',
    text: 'Amount raised, percentage funded, number of backers and days left sit on every campaign page, and update with each pledge.',
    icon: (
      <svg {...iconProps}>
        <polyline points="3 17 9 11 13 15 21 7" />
        <polyline points="14 7 21 7 21 14" />
      </svg>
    ),
  },
  {
    title: 'Powered by community',
    text: 'Many small pledges add up to something big. Recent backers are listed on each campaign, so support is visible to everyone.',
    icon: (
      <svg {...iconProps}>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
];

const STEPS = [
  {
    image: stepAccount,
    title: 'Create your account',
    text: 'Sign up in under a minute with your name, email and a password, and tell us whether you are here to create campaigns or to back them.',
  },
  {
    image: stepLaunch,
    title: 'Launch a campaign',
    text: 'Give your idea a title and tell its story. Set a funding target in rupees and a deadline, add a cover image, and it goes live straight away.',
  },
  {
    image: stepPledge,
    title: 'Investors pledge',
    text: 'People who believe in your idea back it with ₹500, ₹1,000, ₹5,000 or any amount they choose, and can pledge again whenever they like.',
  },
  {
    image: stepGrow,
    title: 'Watch it grow',
    text: 'Every pledge instantly updates the amount raised, the percentage funded and the backer count. Pledging stays open until the deadline.',
  },
];

const AUDIENCES = [
  {
    tag: 'For Startups',
    title: 'Turn an idea into a funded project',
    points: [
      'Launch a campaign with a idea that tells a story of your product ',
      'Add a cover image so your idea stands out',
      'See every new backer and how close you are to your goal',
      'Cancel a campaign at any time if your plans change',
    ],
  },
  {
    tag: 'For Investors',
    title: 'Help the ideas you believe in happen',
    points: [
      'Discover ideas and read the story behind each one',
      'Pledge minimum amount comapny has decided to accept for the idea',
      'Check progress, investors and days left before you commit',
      'Back the same idea again whenever you want to give more',
    ],
  },
];

const FAQS = [
  {
    question: 'Does GrowMore take real money?',
    answer:
      'Not yet. GrowMore is currently a prototype: pledges are recorded and shown on the campaign, but no payment is taken and no card details are ever asked for.',
  },
  {
    question: 'Who can start a campaign?',
    answer:
      'Anyone with a GrowMore account. You need a title, a description of at least a few sentences, a funding target and a deadline in the future.',
  },
  {
    question: 'Can I back the same campaign more than once?',
    answer:
      'Yes. Each pledge adds to the amount raised, and you are still counted as a single backer however many times you pledge.',
  },
  {
    question: 'Can creators back their own campaign?',
    answer:
      'No. Only other people can pledge to a campaign, so the amount raised always reflects genuine outside support.',
  },
  {
    question: 'Can a campaign raise more than its target?',
    answer:
      'Yes. Reaching the target does not close a campaign. Pledging stays open until the deadline, so popular ideas can go past 100%.',
  },
  {
    question: 'What happens when the deadline passes?',
    answer:
      'The campaign stops accepting pledges. Its page stays visible, showing the final amount raised and everyone who backed it.',
  },
];

const DEMO = { target: 50000, raised: 32000, backers: 18 };
const DEMO_AMOUNTS = [500, 1000, 5000];

const PledgeDemo = () => {
  const [pledged, setPledged] = useState(0);

  const raised = DEMO.raised + pledged;
  const backers = DEMO.backers + (pledged > 0 ? 1 : 0);
  const percent = Math.min(100, Math.round((raised / DEMO.target) * 100));

  let message = 'Pick an amount to see what happens when someone backs a campaign.';
  if (pledged > 0) {
    message = `You have pledged ${currency.format(pledged)} so far. Pledge again: the total grows, but you still count as one backer.`;
  }
  if (raised >= DEMO.target) {
    message = `Target reached with ${currency.format(raised)} raised! Pledging would stay open until the deadline.`;
  }

  return (
    <div className="demo-card">
      <img
        src={demoCover}
        alt="Illustration of a school with a garden growing on its roof"
        className="demo-cover"
      />

      <div className="demo-body">
        <StatusPill status="active" />
        <h3 className="card-title">Rooftop Garden for Sunrise School</h3>
        <p className="card-creator">Example campaign</p>

        <div className="progress progress-lg">
          <div className="progress-fill" style={{ width: `${percent}%` }} />
        </div>

        <div className="demo-stats">
          <div>
            <strong>{currency.format(raised)}</strong>
            <span>of {currency.format(DEMO.target)}</span>
          </div>
          <div>
            <strong>{percent}%</strong>
            <span>funded</span>
          </div>
          <div>
            <strong>{backers}</strong>
            <span>backers</span>
          </div>
        </div>

        <div className="amount-presets">
          {DEMO_AMOUNTS.map((amount) => (
            <button
              key={amount}
              type="button"
              className="btn btn-primary"
              onClick={() => setPledged((current) => current + amount)}
            >
              Pledge {currency.format(amount)}
            </button>
          ))}
        </div>

        <p className="demo-message" aria-live="polite">
          {message}
        </p>

        {pledged > 0 && (
          <button type="button" className="demo-reset" onClick={() => setPledged(0)}>
            Reset demo
          </button>
        )}
      </div>
    </div>
  );
};

const Landing = () => {
  const { user, loading } = useAuth();

  if (!loading && user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="landing">
      <section className="landing-hero">
        <div>
          <span className="eyebrow">Crowdfunding for everyday changemakers</span>
          <h1>
            Fund the ideas <em>worth growing.</em>
          </h1>
          <p className="lead">
            GrowMore brings creators and backers together. Share an idea, set a funding target and
            a deadline, and let a community of supporters help it take root, one pledge at a time.
          </p>
          <div className="hero-actions">
            <Link to="/register" className="btn btn-primary btn-lg">
              Start a campaign
            </Link>
            <a href="#how-it-works" className="btn btn-ghost btn-lg">
              See how it works
            </a>
          </div>
          <ul className="hero-points">
            <li>Launch in minutes</li>
            <li>Progress you can see</li>
            <li>No payment details needed</li>
          </ul>
        </div>

        <div className="landing-hero-art">
          <img
            src={heroArt}
            alt="A seedling growing out of stacked coins next to a campaign card showing 77% funded"
          />
        </div>
      </section>

      <section className="landing-section" id="what-is-growmore">
        <div className="section-intro">
          <span className="eyebrow">What is GrowMore?</span>
          <h2>Big ideas, backed by many people</h2>
          <p>
            GrowMore is a crowdfunding platform for people with ideas that deserve a chance: a
            rooftop garden for a school, solar lamps for rural homes, a local art project. Instead of
            waiting for one big investor, creators raise support from many people who care about
            what they are building.
          </p>
        </div>

        <div className="features">
          {FEATURES.map((feature) => (
            <FeatureCard key={feature.title} {...feature} />
          ))}
        </div>
      </section>

      <section className="landing-section" id="how-it-works">
        <div className="section-intro">
          <span className="eyebrow">How it works</span>
          <h2>Four steps from an idea to a backed campaign</h2>
          <p>Here is the whole journey on GrowMore, from signing up to watching the support roll in.</p>
        </div>

        <ol className="steps">
          {STEPS.map((step, index) => (
            <StepCard key={step.title} number={index + 1} {...step} />
          ))}
        </ol>
      </section>

      <section className="demo" id="try-it">
        <div className="demo-copy">
          <span className="eyebrow">Try it yourself</span>
          <h2>See a pledge in action</h2>
          <p>
            This example campaign behaves just like a real one on GrowMore. Back it and watch what
            changes:
          </p>
          <ol className="demo-points">
            <li>
              <strong>The amount raised</strong> goes up by exactly what you pledge
            </li>
            <li>
              <strong>The progress bar</strong> fills towards the funding target
            </li>
            <li>
              <strong>The backer count</strong> goes up by one, and only once, however many times
              you pledge
            </li>
          </ol>
          <p className="hint">Demo only. Nothing here is saved.</p>
        </div>

        <PledgeDemo />
      </section>

      <section className="landing-section">
        <div className="section-intro">
          <span className="eyebrow">Who it is for</span>
          <h2>Built for both sides of an idea</h2>
        </div>

        <div className="audiences">
          {AUDIENCES.map((audience) => (
            <article key={audience.tag} className="audience">
              <span className="audience-tag">{audience.tag}</span>
              <h3>{audience.title}</h3>
              <ul>
                {audience.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section" id="faq">
        <div className="section-intro">
          <span className="eyebrow">Questions</span>
          <h2>Good to know</h2>
        </div>

        <div className="faq">
          {FAQS.map((item) => (
            <details key={item.question}>
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="cta">
        <h2>Your idea could be the next one to grow.</h2>
        <p>
          Create a free account to launch your first campaign, or start backing the ideas you
          believe in.
        </p>
        <div className="hero-actions">
          <Link to="/register" className="btn btn-light btn-lg">
            Create your account
          </Link>
          <Link to="/login" className="btn btn-outline-light btn-lg">
            I already have an account
          </Link>
        </div>
      </section>

      <footer className="landing-footer">
        <span className="brand">
          Grow<span>More</span>
        </span>
        <span>© {new Date().getFullYear()} GrowMore · A crowdfunding prototype</span>
      </footer>
    </div>
  );
};

export default Landing;
