/* What birds like what? Builds a list of food from the birds ticked, for the time of year. */

if (!customElements.get('bird-guide')) {
  class BirdGuide extends HTMLElement {
    connectedCallback() {
      this.find = (name) => this.querySelector(`[data-bird-${name}]`);
      this.birds = [...this.querySelectorAll('[data-bird]')];
      this.foods = [...this.querySelectorAll('[data-food]')];
      this.addEventListener('change', (event) => { if (event.target.matches('[data-bird]')) this.update(true); });
      this.find('jump').addEventListener('click', (event) => {
        event.preventDefault();
        this.find('result').scrollIntoView({ block: 'start' });
        this.find('result').focus({ preventScroll: true });
      });
      this.update(false);
    }

    // Handles a pause that runs over New Year too
    paused(month = new Date().getMonth() + 1) {
      const from = Number(this.dataset.pauseFrom);
      const to = Number(this.dataset.pauseTo);
      return from <= to ? month >= from && month <= to : month >= from || month <= to;
    }

    update(announce) {
      const chosen = this.birds.filter((bird) => bird.checked);
      const paused = this.paused();
      let later = 0;

      this.foods.forEach((food) => {
        const likes = chosen.filter((bird) => bird.dataset.foods.split(',').includes(food.dataset.food));
        const wait = paused && food.dataset.season === 'winter';
        food.hidden = likes.length === 0;
        food.querySelector('[data-food-birds]').textContent = likes.map((bird) => bird.dataset.bird).join(', ');
        food.querySelector('[data-food-for]').hidden = false;
        this.find(wait ? 'later-foods' : 'foods').append(food);
        if (wait && likes.length) later += 1;
      });
      this.find('later').hidden = later === 0;

      const plants = chosen.filter((bird) => bird.dataset.plant);
      this.find('plants').hidden = plants.length === 0;
      this.find('plant-list').replaceChildren(...plants.map((bird) => {
        const item = document.createElement('li');
        item.textContent = `${bird.dataset.bird}: ${bird.dataset.plant}`;
        return item;
      }));

      const count = chosen.length;
      const text = (count === 1 ? this.dataset.one : this.dataset.many).replace('[count]', count);
      this.find('prompt').hidden = count > 0;
      this.find('jump').hidden = count === 0;
      this.find('jump').textContent = text;
      if (announce) this.find('status').textContent = count ? text : '';
    }
  }
  customElements.define('bird-guide', BirdGuide);
}
