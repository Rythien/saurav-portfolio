import Screen, { Headline } from '../../components/Screen'
import { SCREEN_PHOTOS } from '../../photos'

/**
 * Chapter 02's closing statement (subRole's first clause), on red: display type only. Two words, one at the
 * photo's top edge and one at its bottom, each sliding in from its own side.
 */
export default function SecuringNetworks() {
  return (
    <Screen as="div" name="networks" photo={SCREEN_PHOTOS.portrait} focus="50% 40%" entrance="tear" slide>
      <Headline lines={['Securing', '[networks].']} />
    </Screen>
  )
}
