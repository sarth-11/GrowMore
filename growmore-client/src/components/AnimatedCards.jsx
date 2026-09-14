import { MotionConfig, motion } from 'framer-motion';

// One shared spring so every hover effect on the landing page feels the same.
const spring = { type: 'spring', stiffness: 320, damping: 22 };

// Both shadows use the same shape (px units + rgba) — Framer Motion can only
// animate between two shadows written the same way.
const cardVariants = {
  rest: { y: 0, borderColor: '#e2e5e0', boxShadow: '0px 0px 0px rgba(28, 33, 25, 0)' },
  hover: { y: -8, borderColor: '#9dc4ab', boxShadow: '0px 18px 36px rgba(28, 33, 25, 0.1)' },
};

const iconVariants = {
  rest: { rotate: 0, scale: 1, backgroundColor: '#dcf0e3', color: '#245f3d' },
  hover: { rotate: -8, scale: 1.12, backgroundColor: '#2f7d4f', color: '#ffffff' },
};

const imageVariants = {
  rest: { scale: 1 },
  hover: { scale: 1.06 },
};

const badgeVariants = {
  rest: { scale: 1 },
  hover: { scale: 1.18 },
};

// The inner pieces only declare `variants` — they inherit the card's "rest" and
// "hover" state, so hovering anywhere on a card animates its icon or image too.
// reducedMotion="user" switches off the movement for anyone whose device is set
// to reduce motion; the colour changes still happen.

export const FeatureCard = ({ icon, title, text }) => (
  <MotionConfig reducedMotion="user" transition={spring}>
    <motion.article
      className="feature"
      variants={cardVariants}
      initial="rest"
      animate="rest"
      whileHover="hover"
    >
      <motion.div className="feature-icon" variants={iconVariants}>
        {icon}
      </motion.div>
      <h3>{title}</h3>
      <p>{text}</p>
    </motion.article>
  </MotionConfig>
);

export const StepCard = ({ image, number, title, text }) => (
  <MotionConfig reducedMotion="user" transition={spring}>
    <motion.li
      className="step"
      variants={cardVariants}
      initial="rest"
      animate="rest"
      whileHover="hover"
    >
      <div className="step-media">
        <motion.img src={image} alt="" variants={imageVariants} />
      </div>
      <motion.span className="step-number" variants={badgeVariants}>
        {number}
      </motion.span>
      <h3>{title}</h3>
      <p>{text}</p>
    </motion.li>
  </MotionConfig>
);
